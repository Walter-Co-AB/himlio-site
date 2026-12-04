// Content from a file into the local dev site: a site's real content (or a prospect's, taken
// from their current website), kept in the repo and loaded the same way every time. Part of
// @himlio/site; the format is in docs/content-file.md.
//
//   himlio-site import [content/site.json] [--url http://localhost:4644]
//
// Upserts: what the file names is created or updated (and published, unless "draft"); what it
// doesn't name is left alone. Only against this repo's own `astro dev` server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { readHimlio } from '../dist/config.js';
import { imageSize, richText } from './content.mjs';
import { localBase, localSite } from './local-site.mjs';

const args = process.argv.slice(3);
const file = resolve(
  args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--url') ?? 'content/site.json'
);
if (!existsSync(file)) throw new Error(`no content file at ${file}`);
const content = JSON.parse(readFileSync(file, 'utf8'));
const root = dirname(file); // image paths are relative to the content file
const himlio = readHimlio(process.cwd());
const site = localSite(localBase(args, himlio));
const { api, ok } = site;

const key = () => Math.random().toString(36).slice(2, 10);

// ---- Images: { "file": "media/hero.jpg", "alt": "..." } -------------------------------------

const MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
};

const uploads = new Map(); // path -> uploaded image value
async function image(ref, where) {
  const path = resolve(root, ref.file);
  if (!existsSync(path)) throw new Error(`${where}: no image at ${ref.file}`);
  const cacheKey = `${path}\n${ref.alt ?? ''}`;
  if (!uploads.has(cacheKey)) {
    const mimeType = MIME[extname(path).toLowerCase()];
    if (!mimeType) throw new Error(`${where}: ${ref.file} is not an image type the site takes`);
    const data = readFileSync(path);
    uploads.set(
      cacheKey,
      await site.uploadImage({
        data,
        filename: path.split('/').pop(),
        mimeType,
        ...imageSize(data),
        alt: ref.alt ?? '',
      })
    );
  }
  return uploads.get(cacheKey);
}
const isImageRef = (v) =>
  v && typeof v === 'object' && !Array.isArray(v) && typeof v.file === 'string';

// ---- Values checked against the content model ----------------------------------------------

async function value(field, v, where) {
  if (v === null || v === undefined) return v;
  switch (field.type) {
    case 'image':
      if (isImageRef(v)) return image(v, where);
      return v;
    case 'portableText':
      if (typeof v === 'string') return richText(v);
      return v;
    case 'repeater': {
      if (!Array.isArray(v)) throw new Error(`${where}: a list is expected`);
      const subs = field.validation?.subFields ?? [];
      return Promise.all(
        v.map(async (item, i) => ({
          _key: item._key ?? key(),
          ...(await fields(subs, item, `${where}[${i}]`)),
        }))
      );
    }
    case 'select': {
      const options = field.validation?.options ?? field.options;
      if (options && !options.includes(v))
        throw new Error(`${where}: "${v}" is not one of ${options.join(', ')}`);
      return v;
    }
    default:
      return v;
  }
}

async function fields(defs, data, where) {
  const bySlug = new Map(defs.map((f) => [f.slug, f]));
  const out = {};
  for (const [slug, v] of Object.entries(data)) {
    if (slug === '_type' || slug === '_key') continue;
    const field = bySlug.get(slug);
    if (!field)
      throw new Error(
        `${where}: no field "${slug}" (it has ${[...bySlug.keys()].join(', ') || 'none'})`
      );
    out[slug] = await value(field, v, `${where}.${slug}`);
  }
  for (const f of defs)
    if (f.required && (out[f.slug] === undefined || out[f.slug] === ''))
      throw new Error(`${where}: "${f.slug}" is required`);
  return out;
}

let blockTypes;
async function blocks(list, field, where) {
  blockTypes ??= new Map(
    ok(await api('GET', '/_emdash/api/schema/block-types'), 'list block types').data.items.map(
      (t) => [t.slug, t]
    )
  );
  const allowed = field.validation?.allowedTypes ?? [...blockTypes.keys()];
  return Promise.all(
    list.map(async (b, i) => {
      const at = `${where}[${i}]`;
      const type = blockTypes.get(b._type);
      if (!type || !allowed.includes(b._type))
        throw new Error(
          `${at}: "${b._type}" is not a section here (allowed: ${allowed.join(', ')})`
        );
      const version = type.versions.find((x) => x.version === type.currentVersion);
      return {
        _type: b._type,
        _key: b._key ?? key(),
        ...(await fields(version.fields, b, `${at} ${b._type}`)),
      };
    })
  );
}

const schemas = new Map();
async function entry(collection, slug, data) {
  if (!schemas.has(collection)) {
    const r = await api('GET', `/_emdash/api/schema/collections/${collection}?includeFields=true`);
    if (r.status !== 200) throw new Error(`no collection "${collection}" on this site`);
    schemas.set(collection, r.json.data.item.fields);
  }
  const defs = schemas.get(collection);
  const where = `${collection}.${slug}`;
  const { draft, ...rest } = data;
  const out = {};
  const bySlug = new Map(defs.map((f) => [f.slug, f]));
  for (const [name, v] of Object.entries(rest)) {
    const field = bySlug.get(name);
    if (!field)
      throw new Error(`${where}: no field "${name}" (it has ${[...bySlug.keys()].join(', ')})`);
    out[name] =
      field.type === 'blocks' && Array.isArray(v)
        ? await blocks(v, field, `${where}.${name}`)
        : await value(field, v, `${where}.${name}`);
  }
  return { data: out, draft: draft === true };
}

// ---- Settings, menus ------------------------------------------------------------------------

async function settings(s) {
  const out = { ...s };
  for (const name of ['logo', 'favicon'])
    if (isImageRef(s[name])) out[name] = await mediaRef(s[name], `settings.${name}`);
  if (isImageRef(s.seo?.defaultOgImage))
    out.seo = {
      ...s.seo,
      defaultOgImage: await mediaRef(s.seo.defaultOgImage, 'settings.seo.defaultOgImage'),
    };
  return out;
}
const mediaRef = async (ref, where) => {
  const img = await image(ref, where);
  return { mediaId: img.id, alt: ref.alt ?? '' };
};

/** Replaces a menu's items: [{ "label": "Om oss", "url": "/om-oss" }, ...]. */
async function menu(name, items) {
  const at = `/_emdash/api/menus/${encodeURIComponent(name)}`;
  let current = await api('GET', at);
  if (current.status === 404) {
    ok(await api('POST', '/_emdash/api/menus', { name, label: name }), `create menu ${name}`);
    current = await api('GET', at);
  }
  for (const item of ok(current, `read menu ${name}`).data.items ?? [])
    ok(await api('DELETE', `${at}/items/${item.id}`), `clear menu ${name}`);
  for (const [i, item] of items.entries())
    ok(
      await api('POST', `${at}/items`, {
        type: 'custom',
        label: item.label,
        customUrl: item.url,
        ...(item.target ? { target: item.target } : {}),
        sortOrder: i,
      }),
      `menu ${name}: ${item.label}`
    );
}

// ---- Run ------------------------------------------------------------------------------------

const KNOWN = new Set(['$schema', 'settings', 'company', 'pages', 'posts', 'collections', 'menus']);
for (const k of Object.keys(content))
  if (!KNOWN.has(k))
    throw new Error(`${file}: unknown key "${k}" (known: ${[...KNOWN].join(', ')})`);

await site.connect();

// Everything is checked (and images uploaded) before anything is written, so a mistake in
// the file leaves the site as it was.
const settingsBody = content.settings ? await settings(content.settings) : undefined;
const company = content.company
  ? (await entry('company', 'company-details', { title: 'Company details', ...content.company }))
      .data
  : undefined;
// Collections in order: posts before pages, so News sections have something to list.
const collections = {
  ...(content.posts ? { posts: content.posts } : {}),
  ...(content.collections ?? {}),
  ...(content.pages ? { pages: content.pages } : {}),
};
const writes = [];
for (const [collection, entries] of Object.entries(collections))
  for (const [slug, raw] of Object.entries(entries))
    writes.push({ collection, slug, ...(await entry(collection, slug, raw)) });
for (const [name, items] of Object.entries(content.menus ?? {}))
  for (const [i, item] of items.entries())
    if (typeof item?.label !== 'string' || !item.label || typeof item.url !== 'string')
      throw new Error(`menus.${name}[${i}]: needs "label" and "url"`);

if (settingsBody) ok(await api('POST', '/_emdash/api/settings', settingsBody), 'settings');
if (company) await site.setCompany(company);
for (const { collection, slug, data, draft } of writes)
  await site.upsertEntry(collection, slug, data, { draft });
for (const [name, items] of Object.entries(content.menus ?? {})) await menu(name, items);
const count = writes.length;

console.log(
  `import: ${count} entries, ${uploads.size} images${content.menus ? `, ${Object.keys(content.menus).length} menus` : ''} from ${file} into ${site.base}`
);
