// The Himlio platform for an Astro site: EmDash (D1, R2, sessions in D1, email, forms, English admin)
// from himlio.json, the Cloudflare adapter with a generated Worker config, the platform
// middleware, and the dev port.
//
//   // astro.config.mjs
//   import { defineHimlioConfig } from '@himlio/site';
//   export default defineHimlioConfig({
//     integrations: [/* the site's own */],
//     himlio: { crons: { '0 3 * * *': './src/cron/nightly.ts' } }, // optional
//   });
//
// A function around the whole config, not just an integration, because Astro needs the adapter
// in the top-level `adapter` field: from an integration list, `astro dev` doesn't run.
import cloudflare from '@astrojs/cloudflare';
import { cacheCloudflare } from '@astrojs/cloudflare/cache';
import react from '@astrojs/react';
import { d1, r2 } from '@emdash-cms/cloudflare';
import { cloudflareEmail } from '@emdash-cms/cloudflare/plugins';
import type { AstroIntegration, AstroUserConfig } from 'astro';
import emdash from 'emdash/astro';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  devPort,
  readExtensions,
  readHimlio,
  readModelMigrations,
  writeGenerated,
  type ExtensionRuntime,
  type HimlioExtension,
  type HimlioFacts,
  type HimlioOptions,
} from './config.js';
import { APP_PATHS, appFiles, readAppOptions, type AppFile } from './app.js';
import { formsPlugin } from './forms-plugin.js';
import { sitePlugin } from './site-plugin.js';

export type { ExtensionRuntime, HimlioExtension, HimlioFacts, HimlioOptions };
export { devPort };

const VIRTUAL_ID = 'virtual:himlio/config';
const RESOLVED_VIRTUAL_ID = '\0' + VIRTUAL_ID;

/** The module behind `virtual:himlio/config`, read by the runtime in the Worker. */
function virtualModule(
  root: string,
  facts: HimlioFacts,
  options: HimlioOptions,
  extensions: HimlioExtension[],
  app: { themeColor: string } | null
): string {
  const crons = Object.entries(options.crons ?? {});
  const minute = extensions.filter((e) => e.everyMinute);
  return [
    ...crons.map(([, path], i) => `import cron${i} from ${JSON.stringify(resolve(root, path))};`),
    ...minute.map((e, i) => `import minute${i} from ${JSON.stringify(e.everyMinute)};`),
    `export const extensionMinute = [${minute.map((e, i) => `{ name: ${JSON.stringify(e.name)}, run: minute${i} }`).join(', ')}];`,
    `export const extensionPluginIds = ${JSON.stringify(extensions.flatMap((e) => (e.plugins ?? []).map((p) => p.id)))};`,
    `export const extensionInstructions = ${JSON.stringify(extensions.flatMap((e) => (e.instructions ? [e.instructions] : [])))};`,
    `export const facts = ${JSON.stringify(facts)};`,
    `export const app = ${JSON.stringify(app)};`,
    `export const modelMigrations = ${JSON.stringify(readModelMigrations(root, options))};`,
    `export const siteCrons = {${crons.map(([expr], i) => `${JSON.stringify(expr)}: cron${i}`).join(', ')}};`,
  ].join('\n');
}

function himlio(options: HimlioOptions) {
  const root = process.cwd();
  const facts = readHimlio(root);
  const extensions = readExtensions(options);
  const app = readAppOptions(root, options.app);
  // The app files, made once per process (the build, or the dev server on first request).
  let files: Promise<AppFile[]> | undefined;
  const appFilesOnce = () => (files ??= appFiles(root, app!, facts.name, facts.locale));
  const configPath = writeGenerated(root, options);

  // The site's public URL from himlio.json: passkeys, OAuth, MCP and links in emails use it.
  // Not in `astro dev`, where it would tie admin sign-in to the real domain, not localhost.
  const isDev = process.argv.slice(2).includes('dev');
  const siteUrl = !isDev && facts.url ? facts.url : undefined;

  // Email through the platform's EMAIL binding, only when himlio.json has `email` (the
  // platform writes it once the binding exists). No Reply-To: these are system emails.
  const emailPlugins = facts.email
    ? [cloudflareEmail({ binding: 'EMAIL', from: { email: facts.email.from, name: facts.name } })]
    : [];

  // Platform settings, set directly in the config: the adapter's hooks run before any
  // integration's, so a session driver set later would be too late (it would add KV).
  const settings = {
    // Workers Cache for public pages (himlio({ cache })); routes and lifetimes: routeRules.
    ...(options.cache ? { cache: { provider: cacheCloudflare() } } : {}),
    site: facts.url ?? undefined,
    output: 'server' as const,
    // Sessions in D1 instead of the Cloudflare adapter's default KV store.
    session: {
      driver: { entrypoint: '@himlio/site/session-driver' },
      ttl: 30 * 24 * 60 * 60,
    },
    server: { port: devPort(facts.slug) },
    devToolbar: { enabled: false },
  };
  const vitePlugin = {
    name: '@himlio/site:virtual-config',
    resolveId: (id: string) => (id === VIRTUAL_ID ? RESOLVED_VIRTUAL_ID : undefined),
    load: (id: string) =>
      id === RESOLVED_VIRTUAL_ID
        ? virtualModule(
            root,
            facts,
            options,
            extensions,
            app ? { themeColor: app.themeColor } : null
          )
        : undefined,
  };

  // Registered after EmDash, so its middleware runs after EmDash's (both "pre").
  const runtime: AstroIntegration = {
    name: '@himlio/site:runtime',
    hooks: {
      'astro:config:setup': ({ addMiddleware }) => {
        addMiddleware({ entrypoint: '@himlio/site/middleware', order: 'pre' });
        // Extensions' middleware, after the platform's (HimlioExtension.middleware).
        for (const { middleware } of extensions)
          if (middleware) addMiddleware({ entrypoint: middleware, order: 'pre' });
      },
      // The app option's manifest and icons (./app.ts): served by the dev server, written into
      // the build's static files. A file of the site's own at the same path is an error.
      'astro:server:setup': ({ server }) => {
        if (!app) return;
        server.middlewares.use((req, res, next) => {
          const path = req.url?.split('?')[0];
          if (!path || !(APP_PATHS as readonly string[]).includes(path)) return next();
          appFilesOnce()
            .then((all) => {
              const file = all.find((f) => f.path === path)!;
              res.setHeader('Content-Type', file.type);
              res.end(file.body);
            })
            .catch(next);
        });
      },
      'astro:build:done': async ({ dir }) => {
        if (!app) return;
        for (const file of await appFilesOnce()) {
          const target = new URL(`.${file.path}`, dir);
          if (existsSync(target))
            throw new Error(
              `[himlio] app: ${file.path} is the site's own (public/); remove it or the app option`
            );
          writeFileSync(target, file.body);
        }
      },
    },
  };

  const adapter = cloudflare({
    configPath,
    // Photos resized by the Images binding when the site turns it on (himlio({ images })),
    // otherwise served as uploaded.
    imageService: options.images ? 'cloudflare-binding' : 'passthrough',
    persistState: { path: resolve(root, '.wrangler/state') },
  });
  const integrations: AstroIntegration[] = [
    react(),
    emdash({
      siteUrl,
      database: d1({ binding: 'DB', session: 'auto', coalesce: true }),
      storage: r2({ binding: 'MEDIA' }),
      // Forms on every site: built in the admin, placed on a page as a Form block in
      // rich text. Honeypot spam protection unless a form chooses otherwise; notifications go
      // out through the email plugin above.
      // Then the extensions' plugins (e.g. booking), when the site lists any.
      plugins: [
        formsPlugin({ defaultSpamProtection: 'honeypot' }),
        sitePlugin(),
        ...extensions.flatMap((e) => e.plugins ?? []),
        ...emailPlugins,
      ],
      admin: {
        siteName: facts.name,
        // The admin is in English, like EmDash, its plugins and the code. The site itself (content
        // and interface text) is in its own language, himlio.json `locale`.
        locales: ['en'],
      },
    }),
    runtime,
  ];
  return { adapter, integrations, settings, vitePlugin, siteUrl: facts.url };
}

/** Hosts Astro may optimise images from: the site's own, and localhost. */
function imageDomains(siteUrl: string | null): string[] {
  const hosts = new Set(['localhost']);
  if (siteUrl) hosts.add(new URL(siteUrl).hostname);
  return [...hosts];
}

export type HimlioConfig = AstroUserConfig & {
  /** The site's own crons, content model, Durable Objects and vars. */
  himlio?: HimlioOptions;
};

/**
 * The site's Astro config with the platform added. The site may set anything Astro allows;
 * its integrations run after the platform's. The platform sets the adapter, output, session,
 * site URL and dev port, and those win.
 */
export function defineHimlioConfig(config: HimlioConfig = {}): AstroUserConfig {
  const { himlio: options = {}, integrations = [], vite = {}, image = {}, ...rest } = config;
  const platform = himlio(options);
  return {
    ...rest,
    ...platform.settings,
    adapter: platform.adapter,
    image: {
      layout: 'constrained',
      responsiveStyles: true,
      // EmDash only resizes media whose absolute URL is on an allowed host: the site's own
      // (media URLs are made absolute with its public address), and localhost for previews.
      ...(options.images ? { domains: imageDomains(platform.siteUrl) } : {}),
      ...image,
    },
    vite: {
      ...vite,
      plugins: [platform.vitePlugin, ...(vite.plugins ?? [])],
      // If the port is taken, `astro dev` fails instead of moving to another one.
      server: { ...vite.server, strictPort: true },
    },
    integrations: [...platform.integrations, ...integrations],
  } as unknown as AstroUserConfig;
}
