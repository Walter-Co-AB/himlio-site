// Shared by the integration and the CLI (Node only): reads himlio.json, works out the dev port,
// and writes `.himlio/`, the generated Worker config and the merged D1 migrations.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { validateSeed, type PluginDescriptor } from 'emdash';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AppOptions } from './app.js';
import { localizeSeed } from './model-locale.js';

/** The platform facts in himlio.json (written by Terraform). */
export interface HimlioFacts {
  slug: string;
  name: string;
  locale: string;
  url: string | null;
  /** The platform's sender, and where visitors' replies go (optional). */
  email?: { from: string; replyTo?: string };
  /**
   * Forms: who gets the notification emails, until the Forms plugin's admin has a field for it
   * (from the customer's platform config). Empty when himlio.json has no `forms`.
   */
  forms: { notify: string[] };
  /** Cloudflare Turnstile's public site key; its secret is the Worker secret TURNSTILE_SECRET. */
  turnstile?: { siteKey: string };
  /** Cloudflare Web Analytics (cookieless visitor statistics): the site's beacon token. */
  analytics?: { cloudflareToken: string };
}

/**
 * A feature package that adds to the platform, such as `@himlio/booking`. The package's
 * function returns it, and the site lists it in its config:
 *
 *   defineHimlioConfig({ himlio: { extensions: [booking()] } })
 *
 * Module specifiers are resolved from the site, so they are usually the package's own exports.
 */
export interface HimlioExtension {
  /** The package's name, for logs and errors (e.g. "@himlio/booking"). */
  name: string;
  /**
   * EmDash plugins it adds (descriptors, as EmDash's integration takes them in `plugins`). The
   * platform also keeps each one's MCP tools turned on for AI connectors.
   */
  plugins?: PluginDescriptor[];
  /** An Astro middleware module (`onRequest`), run after the platform's, before the site's. */
  middleware?: string;
  /**
   * A module whose default export runs on the platform's minute, `(runtime) => Promise<void>`,
   * with the EmDash runtime (ExtensionRuntime); for maintenance such as reminders.
   */
  everyMinute?: string;
  /** Guidance for AI connectors on its tools, added to the platform's MCP instructions. */
  instructions?: string;
}

/** What an extension's `everyMinute` task gets: the EmDash runtime, outside any request. */
export interface ExtensionRuntime {
  handlePluginApiRoute(
    pluginId: string,
    method: string,
    path: string,
    request: Request
  ): Promise<unknown>;
}

export interface HimlioOptions {
  /**
   * Cache public pages in Cloudflare's Workers Cache (Astro's route cache with
   * `cacheCloudflare()`): a hit never runs the Worker, and EmDash purges the pages a publish
   * changes. Which routes are cached, and for how long, is the site's `routeRules`.
   */
  cache?: boolean;
  /**
   * Resize and re-encode photos with Cloudflare's Images binding (`IMAGES`), so visitors get an
   * image sized for its place instead of the original upload. Without the binding at runtime,
   * originals are served.
   */
  images?: boolean;
  /**
   * The web app manifest and home-screen icons, from one square image: `{ icon, themeColor,
   * backgroundColor? }` (AppOptions in ./app.ts). No service worker.
   */
  app?: AppOptions;
  /** Feature packages the site uses, such as `@himlio/booking` (HimlioExtension). */
  extensions?: HimlioExtension[];
  /**
   * The site's own scheduled work: cron expression (5 fields, UTC) → module path, relative to
   * the project root, whose default export is `(controller, env, ctx) => void | Promise<void>`.
   * At most two; the platform uses one more.
   */
  crons?: Record<string, string>;
  /** Directory with the site's own content-model migrations (NNNN_name.json, partial seeds). */
  modelMigrations?: string;
  /**
   * The site's own Durable Objects (SQLite-backed). Export each class from `src/worker.ts`,
   * which must also re-export the platform Worker: `export { default } from '@himlio/site/worker'`.
   */
  durableObjects?: { binding: string; className: string }[];
  /** Plain-text variables for the Worker (not secrets). */
  vars?: Record<string, string>;
}

export const COMPATIBILITY_DATE = '2026-11-01';
export const PLATFORM_CRON = '* * * * *';
export const RESERVED_BINDINGS = new Set([
  'DB',
  'MEDIA',
  'EMAIL',
  'HIMLIO_SLUG',
  'ASSETS',
  'EMDASH_ROOMS',
  'TURNSTILE_SECRET',
]);
const BINDING = /^[A-Z][A-Z0-9_]{0,63}$/;
const CLASS_NAME = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;
const SITE_MIGRATION = /^(\d{4})_[a-z0-9_]{1,80}\.sql$/;
const MODEL_MIGRATION = /^\d{4}_[a-z0-9_]+\.json$/;
const CRON = /^[0-9*/,-]+( [0-9*/,-]+){4}$/;

/** The package's own directory (holds migrations/ and model-migrations/). */
export const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function readHimlio(root: string): HimlioFacts {
  const raw = JSON.parse(
    readFileSync(join(root, 'himlio.json'), 'utf8')
  ) as Partial<HimlioFacts> & {
    email?: { from: string; reply_to?: unknown };
    turnstile?: unknown;
    analytics?: unknown;
  };
  return {
    slug: raw.slug ?? '',
    name: raw.name ?? '',
    locale: raw.locale || 'en',
    url: raw.url ?? null,
    ...(raw.email?.from ? { email: emailFacts(raw.email) } : {}),
    forms: { notify: formRecipients(raw.forms) },
    ...turnstileFacts(raw.turnstile),
    ...analyticsFacts(raw.analytics),
  };
}

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

/** himlio.json `turnstile`: { site_key } or null/absent (no Turnstile). */
function turnstileFacts(raw: unknown): { turnstile?: { siteKey: string } } {
  if (raw === undefined || raw === null) return {};
  const key = (raw as { site_key?: unknown }).site_key;
  if (key === undefined || key === null || key === '') return {};
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{10,100}$/.test(key))
    return fail(
      `himlio.json: turnstile.site_key is not a Turnstile site key: ${JSON.stringify(key)}`
    );
  return { turnstile: { siteKey: key } };
}

/** himlio.json `analytics`: { cloudflare_token } or null/absent (no visitor statistics). */
function analyticsFacts(raw: unknown): { analytics?: { cloudflareToken: string } } {
  if (raw === undefined || raw === null) return {};
  const token = (raw as { cloudflare_token?: unknown }).cloudflare_token;
  if (token === undefined || token === null || token === '') return {};
  if (typeof token !== 'string' || !/^[A-Za-z0-9]{16,64}$/.test(token))
    return fail(
      `himlio.json: analytics.cloudflare_token is not a Web Analytics token: ${JSON.stringify(token)}`
    );
  return { analytics: { cloudflareToken: token } };
}

/** himlio.json `email`: the sender, and `reply_to` (an address, or null/absent for none). */
function emailFacts(email: { from: string; reply_to?: unknown }): {
  from: string;
  replyTo?: string;
} {
  const replyTo = email.reply_to;
  if (replyTo === undefined || replyTo === null || replyTo === '') return { from: email.from };
  if (typeof replyTo !== 'string' || !EMAIL.test(replyTo) || replyTo.length > 254)
    return fail(`himlio.json: email.reply_to is not an email address: ${JSON.stringify(replyTo)}`);
  return { from: email.from, replyTo };
}

/** himlio.json `forms.notify`: a list of plain addresses, or nothing. */
function formRecipients(forms: unknown): string[] {
  if (forms === undefined || forms === null) return [];
  const notify = (forms as { notify?: unknown }).notify;
  if (notify === undefined || notify === null) return [];
  if (!Array.isArray(notify)) fail('himlio.json: forms.notify must be a list of email addresses');
  for (const address of notify as unknown[])
    if (typeof address !== 'string' || !EMAIL.test(address) || address.length > 254)
      fail(`himlio.json: forms.notify has an invalid address: ${JSON.stringify(address)}`);
  return [...new Set(notify as string[])];
}

/**
 * Every repo has its own dev port, so people and agents working on several sites at once never
 * talk to another site's server: 4321 for the starter, 4400–4899 for a customer site.
 */
export function devPort(slug: string): number {
  if (!slug || slug === 'template' || slug === 'starter') return 4321;
  let hash = 0x811c9dc5; // FNV-1a
  for (const ch of slug) hash = Math.imul(hash ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return 4400 + (hash % 500);
}

const fail = (message: string): never => {
  throw new Error(`[himlio] ${message}`);
};

export function validateOptions(options: HimlioOptions): void {
  const crons = Object.keys(options.crons ?? {});
  if (crons.length > 2) fail('crons: at most 2 (the platform uses the third)');
  for (const expr of crons) {
    if (!CRON.test(expr))
      fail(`crons: "${expr}" must be 5 fields of numbers, *, a-b, */n, a,b (UTC)`);
    if (expr === PLATFORM_CRON) fail(`crons: "${PLATFORM_CRON}" is used by the platform`);
  }
  const names = new Set(RESERVED_BINDINGS);
  const claim = (name: string, where: string) => {
    if (!BINDING.test(name)) fail(`${where}: "${name}" must be UPPER_SNAKE_CASE`);
    if (names.has(name)) fail(`${where}: "${name}" is reserved or already used`);
    names.add(name);
  };
  for (const d of options.durableObjects ?? []) {
    claim(d.binding, 'durableObjects');
    if (!CLASS_NAME.test(d.className)) fail(`durableObjects: "${d.className}" is not a class name`);
  }
  for (const [key, value] of Object.entries(options.vars ?? {})) {
    claim(key, 'vars');
    if (typeof value !== 'string') fail(`vars.${key} must be a string`);
  }
}

/** Platform migrations (0001–0099, in the package) plus the site's own (0100+). */
function mergeMigrations(root: string, out: string): void {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const platform = join(packageDir, 'migrations');
  for (const name of readdirSync(platform)) copyFileSync(join(platform, name), join(out, name));
  const site = join(root, 'migrations');
  if (!existsSync(site)) return;
  for (const name of readdirSync(site)) {
    if (name.startsWith('.')) continue;
    const match = SITE_MIGRATION.exec(name);
    if (!match) fail(`migrations/${name}: name must look like 0100_create_bookings.sql`);
    if (Number(match![1]) < 100)
      fail(`migrations/${name}: 0001–0099 belong to the platform; start at 0100`);
    copyFileSync(join(site, name), join(out, name));
  }
}

const MODEL_MIGRATION_KEYS = [
  '$schema',
  'version',
  'meta',
  'blockTypes',
  'collections',
  'content',
  'relabel',
  'allowBlockTypes',
  'addBlockFields',
  'renameEntries',
];

/**
 * `relabel` in a model migration: [{ collection, field?, label?: [from, to], ... }]. A collection
 * may change label, labelSingular and description; a field its label. Each change applies only
 * while the current value is still `from`, so a label the customer changed is kept.
 */
function validateRelabel(relabel: unknown, where: string): void {
  if (!Array.isArray(relabel)) fail(`${where}: relabel must be a list`);
  for (const item of relabel as unknown[]) {
    if (typeof item !== 'object' || item === null || Array.isArray(item))
      fail(`${where}: each relabel entry must be an object`);
    const entry = item as Record<string, unknown>;
    if (typeof entry.collection !== 'string')
      fail(`${where}: each relabel entry needs a collection`);
    const isField = entry.field !== undefined;
    if (isField && typeof entry.field !== 'string')
      fail(`${where}: relabel field must be a string`);
    const allowed = isField ? ['label'] : ['label', 'labelSingular', 'description'];
    const changes = Object.keys(entry).filter((k) => k !== 'collection' && k !== 'field');
    if (changes.length === 0)
      fail(`${where}: relabel entry for ${entry.collection} changes nothing`);
    for (const key of changes) {
      if (!allowed.includes(key))
        fail(`${where}: relabel can't change "${key}" of a ${isField ? 'field' : 'collection'}`);
      const pair = entry[key];
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((v) => typeof v === 'string'))
        fail(`${where}: relabel ${key} must be ["from", "to"]`);
    }
  }
}

/**
 * `allowBlockTypes` in a model migration: [{ collection, field, add: ["block_type", ...] }]. Adds
 * block types to a blocks field's allowed list (e.g. a new section type on `pages.content`).
 */
function validateAllowBlockTypes(value: unknown, where: string): void {
  if (!Array.isArray(value)) fail(`${where}: allowBlockTypes must be a list`);
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null || Array.isArray(item))
      fail(`${where}: each allowBlockTypes entry must be an object`);
    const entry = item as Record<string, unknown>;
    if (typeof entry.collection !== 'string' || typeof entry.field !== 'string')
      fail(`${where}: each allowBlockTypes entry needs a collection and a field`);
    const add = entry.add;
    if (
      !Array.isArray(add) ||
      add.length === 0 ||
      !add.every((t) => typeof t === 'string' && /^[a-z][a-z0-9_]*$/.test(t))
    )
      fail(`${where}: allowBlockTypes add must list block type slugs`);
    for (const key of Object.keys(entry))
      if (!['collection', 'field', 'add'].includes(key))
        fail(`${where}: allowBlockTypes entries take collection, field and add (found "${key}")`);
  }
}

const BLOCK_FIELD_TYPES = [
  'string',
  'text',
  'url',
  'number',
  'integer',
  'boolean',
  'datetime',
  'select',
  'multiSelect',
  'portableText',
  'image',
  'file',
  'repeater',
];

/**
 * `addBlockFields` in a model migration: [{ blockType, fields: [{ slug, label, type, ... }] }].
 * Adds optional fields to an existing block type. EmDash checks the rest of each field (options
 * of a select, sub-fields of a repeater) when it applies them; the build checks what it can.
 */
function validateAddBlockFields(value: unknown, where: string): void {
  if (!Array.isArray(value)) fail(`${where}: addBlockFields must be a list`);
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null || Array.isArray(item))
      fail(`${where}: each addBlockFields entry must be an object`);
    const entry = item as Record<string, unknown>;
    for (const key of Object.keys(entry))
      if (!['blockType', 'fields'].includes(key))
        fail(`${where}: addBlockFields entries take blockType and fields (found "${key}")`);
    if (typeof entry.blockType !== 'string' || !/^[a-z][a-z0-9_]*$/.test(entry.blockType))
      fail(`${where}: each addBlockFields entry needs a blockType slug`);
    const fields = entry.fields;
    if (!Array.isArray(fields) || fields.length === 0)
      fail(`${where}: addBlockFields ${entry.blockType}: fields must be a non-empty list`);
    for (const f of fields as Record<string, unknown>[]) {
      const at = `${where}: addBlockFields ${entry.blockType}`;
      if (typeof f !== 'object' || f === null) fail(`${at}: each field must be an object`);
      if (typeof f.slug !== 'string' || !/^[a-z][a-z0-9_]*$/.test(f.slug))
        fail(`${at}: each field needs a slug (lowercase, a-z0-9_)`);
      if (typeof f.label !== 'string' || !f.label.trim()) fail(`${at}.${f.slug}: needs a label`);
      if (typeof f.type !== 'string' || !BLOCK_FIELD_TYPES.includes(f.type))
        fail(`${at}.${f.slug}: unknown type "${String(f.type)}"`);
      if (f.required === true)
        fail(`${at}.${f.slug}: a field added to an existing block type must be optional`);
      if (
        (f.type === 'select' || f.type === 'multiSelect') &&
        !Array.isArray((f.validation as { options?: unknown } | undefined)?.options)
      )
        fail(`${at}.${f.slug}: a ${f.type} needs validation.options`);
    }
  }
}

/**
 * `renameEntries` in a model migration: [{ collection, slug: ["from", "to"], title?: [...] }].
 */
function validateRenameEntries(value: unknown, where: string): void {
  if (!Array.isArray(value)) fail(`${where}: renameEntries must be a list`);
  const pair = (v: unknown) =>
    Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'string' && x.trim());
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null || Array.isArray(item))
      fail(`${where}: each renameEntries entry must be an object`);
    const entry = item as Record<string, unknown>;
    for (const key of Object.keys(entry))
      if (!['collection', 'slug', 'title'].includes(key))
        fail(`${where}: renameEntries entries take collection, slug and title (found "${key}")`);
    if (typeof entry.collection !== 'string')
      fail(`${where}: each renameEntries entry needs a collection`);
    if (!pair(entry.slug)) fail(`${where}: renameEntries slug must be ["from", "to"]`);
    if (!(entry.slug as string[]).every((s) => /^[a-z0-9][a-z0-9-]*$/.test(s)))
      fail(`${where}: renameEntries slugs must be lowercase (a-z0-9-)`);
    if (entry.title !== undefined && !pair(entry.title))
      fail(`${where}: renameEntries title must be ["from", "to"]`);
  }
}

/** Keys only the platform's own migrations may have (runtime/model-migrations.ts). */
const PLATFORM_ONLY_KEYS = ['privacyPage', 'privacyPolicyAsText'];

/** Platform model migrations (unprefixed names) and the site's own ("site/NNNN_name"). */
export function readModelMigrations(root: string, options: HimlioOptions) {
  const list: { name: string; seed: unknown }[] = [];
  const read = (dir: string, prefix: string) => {
    if (!existsSync(dir)) return;
    for (const file of readdirSync(dir).sort()) {
      if (!file.endsWith('.json')) continue;
      if (!MODEL_MIGRATION.test(file))
        fail(`${dir}/${file}: name must look like 0001_add_fields.json`);
      const seed = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      for (const key of Object.keys(seed))
        if (
          !MODEL_MIGRATION_KEYS.includes(key) &&
          !(PLATFORM_ONLY_KEYS.includes(key) && prefix === '')
        )
          fail(
            `${dir}/${file}: only blockTypes, collections, content, relabel, allowBlockTypes, addBlockFields and renameEntries are allowed (found "${key}")`
          );
      if (seed.relabel !== undefined) validateRelabel(seed.relabel, `${dir}/${file}`);
      if (seed.allowBlockTypes !== undefined)
        validateAllowBlockTypes(seed.allowBlockTypes, `${dir}/${file}`);
      if (seed.addBlockFields !== undefined)
        validateAddBlockFields(seed.addBlockFields, `${dir}/${file}`);
      if (seed.renameEntries !== undefined)
        validateRenameEntries(seed.renameEntries, `${dir}/${file}`);
      // The same check the runner makes before applying: catch it in the build, not on the
      // live site, where a failing migration is retried every minute and never applied.
      const {
        relabel: _relabel,
        allowBlockTypes: _allow,
        addBlockFields: _add,
        renameEntries: _rename,
        privacyPage: _privacy,
        privacyPolicyAsText: _privacyText,
        ...plain
      } = seed;
      // Every language's urlPattern must be valid, so check the seed once per language given.
      const languages = new Set(['en']);
      for (const c of (plain.collections ?? []) as { urlPattern?: unknown }[])
        if (typeof c.urlPattern === 'object' && c.urlPattern !== null)
          for (const lang of Object.keys(c.urlPattern)) languages.add(lang);
      for (const lang of languages) {
        let errors: string[];
        try {
          const validation = validateSeed(localizeSeed(plain, lang));
          errors = validation.valid ? [] : validation.errors;
        } catch (error) {
          errors = [(error as Error).message];
        }
        if (errors.length) fail(`${dir}/${file}: ${errors.join('; ')}`);
      }
      list.push({ name: prefix + file.replace(/\.json$/, ''), seed });
    }
  };
  read(join(packageDir, 'model-migrations'), '');
  if (options.modelMigrations) read(resolve(root, options.modelMigrations), 'site/');
  return list;
}

/** Writes `.himlio/wrangler.json` and `.himlio/migrations/`. Returns the config path. */
export function writeGenerated(root: string, options: HimlioOptions): string {
  validateOptions(options);
  const facts = readHimlio(root);
  const dir = join(root, '.himlio');
  mkdirSync(dir, { recursive: true });
  mergeMigrations(root, join(dir, 'migrations'));

  const siteWorker = join(root, 'src', 'worker.ts');
  const main = existsSync(siteWorker)
    ? siteWorker
    : join(packageDir, 'dist', 'runtime', 'worker.js');
  if ((options.durableObjects?.length ?? 0) > 0 && !existsSync(siteWorker))
    fail(
      'durableObjects need src/worker.ts that exports the classes and re-exports @himlio/site/worker'
    );

  const siteDOs = options.durableObjects ?? [];
  // DB, MEDIA, EMAIL and HIMLIO_SLUG are for local development only: in production the
  // platform adds them, and the build artifact leaves them out.
  const config = {
    name: 'himlio-site',
    main,
    compatibility_date: COMPATIBILITY_DATE,
    compatibility_flags: ['nodejs_compat'],
    d1_databases: [{ binding: 'DB', database_name: 'himlio-local', migrations_dir: 'migrations' }],
    r2_buckets: [{ binding: 'MEDIA', bucket_name: 'himlio-local-media' }],
    send_email: [{ name: 'EMAIL' }],
    vars: { HIMLIO_SLUG: facts.slug, ...(options.vars ?? {}) },
    durable_objects: {
      bindings: [
        // Co-editing rooms in the admin. EmDash looks the binding up by this name.
        { name: 'EMDASH_ROOMS', class_name: 'EmDashRoom' },
        ...siteDOs.map((d) => ({ name: d.binding, class_name: d.className })),
      ],
    },
    migrations: [
      { tag: 'v1', new_sqlite_classes: ['EmDashRoom'] },
      ...siteDOs.map((d) => ({ tag: `site-${d.className}`, new_sqlite_classes: [d.className] })),
    ],
    triggers: { crons: [PLATFORM_CRON, ...Object.keys(options.crons ?? {})] },
  };
  const path = join(dir, 'wrangler.json');
  writeFileSync(path, JSON.stringify(config, null, 2) + '\n');
  return path;
}

/** Checks the extensions a site lists (HimlioExtension) and returns them. */
export function readExtensions(options: HimlioOptions): HimlioExtension[] {
  const list = options.extensions ?? [];
  if (!Array.isArray(list)) fail('himlio.extensions must be a list, e.g. [booking()]');
  const names = new Set<string>();
  const pluginIds = new Set<string>();
  for (const ext of list) {
    if (!ext || typeof ext !== 'object' || typeof ext.name !== 'string' || !ext.name)
      fail("himlio.extensions: each one needs a name (call the package's function: booking())");
    if (names.has(ext.name)) fail(`himlio.extensions: ${ext.name} is listed twice`);
    names.add(ext.name);
    for (const key of ['middleware', 'everyMinute', 'instructions'] as const)
      if (ext[key] !== undefined && (typeof ext[key] !== 'string' || !ext[key]))
        fail(`himlio.extensions: ${ext.name}: ${key} must be a non-empty string`);
    for (const plugin of ext.plugins ?? []) {
      if (!plugin?.id) fail(`himlio.extensions: ${ext.name}: a plugin without an id`);
      if (pluginIds.has(plugin.id) || ['himlio-site', 'emdash-forms'].includes(plugin.id))
        fail(`himlio.extensions: ${ext.name}: the plugin id ${plugin.id} is taken`);
      pluginIds.add(plugin.id);
    }
  }
  return list;
}
