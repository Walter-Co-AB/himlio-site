# @himlio/site

The Himlio platform for a customer website: an [EmDash](https://github.com/emdash-cms/emdash)
(Astro CMS) site on Cloudflare Workers for Platforms. A site's repo holds its design and its own
code. This package brings everything the platform owns, and updates by version.

Working on a site: [docs/site-agents.md](docs/site-agents.md) (the rules a site's `AGENTS.md`
imports), [docs/design.md](docs/design.md) (designing it) and [CHANGELOG.md](CHANGELOG.md) (what
each version needs from sites).

## Use

```js
// astro.config.mjs
import { defineHimlioConfig } from '@himlio/site';

export default defineHimlioConfig({
  integrations: [], // the site's own
});
```

```astro
---
// in a page or component
import { contactDetails, siteDescription, himlio } from '@himlio/site/runtime';
const details = await contactDetails(Astro.cache);
---
```

```json
// package.json
"scripts": { "dev": "himlio-site dev", "build": "himlio-site build" }
```

`defineHimlioConfig()` adds:

- EmDash on D1 (`DB`) and R2 (`MEDIA`), set up from `himlio.json` (name, locale, URL, email
  sender), with the admin in English (the site itself is in its `locale`, e.g. `sv`; English when unset);
- sessions in D1, and email through the platform's `EMAIL` binding once `himlio.json` has
  `email.from`;
- the Cloudflare adapter with a generated Worker config (`.himlio/wrangler.json`; there is no
  `wrangler.jsonc` in a site);
- the platform middleware, the Worker entry (`/_himlio/cron`, OAuth scope limits for AI
  connectors, MCP guidance for connectors);
- the platform content model (`company`, Company details) and D1 tables, applied to every
  site automatically;
- the dev port: 4321 for the starter, 4400–4899 per customer site from its slug.

EmDash is pinned by this package, so a site can't drift to another EmDash version.

## Entry points

A site imports only these; they follow semver (a breaking change is a major version):

| Import                                                                                     | For                                                          |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `@himlio/site`                                                                             | `defineHimlioConfig()` in `astro.config.mjs`                 |
| `@himlio/site/runtime`                                                                     | The runtime helpers below                                    |
| `@himlio/site/emdash`, `@himlio/site/emdash/ui`, `@himlio/site/emdash/page`, `.../runtime` | EmDash itself, at the version this package pins              |
| `@himlio/site/forms`                                                                       | Forms outside content                                        |
| `@himlio/site/worker`                                                                      | Re-exporting the platform Worker next to own Durable Objects |

The package exports more (`/middleware`, `/session-driver`, `/forms/plugin`, `/site/plugin`), but only
for the platform and EmDash to load: they are internal and change without notice. What
`himlio.json` holds is its own contract: [docs/himlio-json.md](docs/himlio-json.md).

## Runtime helpers (`@himlio/site/runtime`)

| Export                                                         | What                                                                                                                            |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `himlio`                                                       | Platform facts from `himlio.json`: slug, name, locale, url, email.                                                              |
| `localized({ en, sv })`                                        | The object for the site's language (`locale`; `sv-SE` → `sv`, unknown → `en`): interface text visitors read that isn't content. |
| `contactDetails(Astro.cache)`                                  | Phone, email, address, org number and opening hours from the admin (the one `company` entry). Empty fields are left out.        |
| `hasContactDetails(details)`, `telHref(phone)`                 | Helpers for the above.                                                                                                          |
| `siteDescription(Astro.cache)`                                 | The Tagline from the admin (Settings → General), or `undefined`.                                                                |
| `socialLinks(Astro.cache)`, `socialLinksFrom(settings.social)` | The social profiles from Settings → Social as `{ network, label, url }`; a username or a full URL both work.                    |
| `newsPath()`, `postPath(slug)`, `feedPath()`                   | News URLs in the site's language: `"nyheter"`, `/nyheter/<slug>`, `/nyheter/rss.xml` on a Swedish site.                         |

Pass `Astro.cache` so cached pages are purged when the content changes.

## EmDash (`@himlio/site/emdash`)

EmDash is a dependency of this package, pinned to one version, not of the site. Import it
through the package, so a site always uses the EmDash the platform was tested with:

| Instead of       | Import from                   |
| ---------------- | ----------------------------- |
| `emdash`         | `@himlio/site/emdash`         |
| `emdash/ui`      | `@himlio/site/emdash/ui`      |
| `emdash/page`    | `@himlio/site/emdash/page`    |
| `emdash/runtime` | `@himlio/site/emdash/runtime` |

They re-export EmDash's own modules unchanged, so EmDash's documentation applies. An EmDash
update that breaks what they export is a major version of this package. (`emdash-env.d.ts`,
which EmDash generates with the collection types, still names `emdash`; leave it as it is.)

## Forms (`@himlio/site/forms`)

Every site has EmDash's Forms plugin ([`@emdash-cms/plugin-forms`](https://www.npmjs.com/package/@emdash-cms/plugin-forms),
pinned): the customer builds forms in the admin under Forms and reads the submissions there.
A form goes on a page as a Form block in rich text (a Text section's body), rendered by the
plugin with `.ec-form` classes for the site to style (the starter does it in
`src/styles/forms.css`). Outside rich text: `import { Form } from '@himlio/site/forms'`, then
`<Form id="contact" />` (the form's slug or id).

- Spam protection is a honeypot by default. A form set to Turnstile uses the Forms plugin's own
  key pair (its settings in the admin), not the platform's Turnstile keys; ask Walter & Co.
- Notifications go to the form's addresses through the platform's email, with Reply-To set to the
  sender's address. In `astro dev` they are written to the log instead.
- **Recipients come from the platform config** (`himlio.json` `forms.notify`, set by Walter & Co)
  until the plugin's admin has a field for them: a form saved without recipients gets that list,
  and on the platform's minute cron so does any stored form that has none. A form that already
  has recipients keeps them. No `forms` in `himlio.json` means no default, and no notifications.
- Submissions are personal data, so they are kept at most 12 months: a form's retention is
  1–365 days, 365 by default. "0 = forever" in the admin and anything over 365 are saved as 365.
  The plugin deletes expired submissions weekly, on the platform's cron.
- No autoresponder: it would email any address a visitor types in, from the platform's sender.
  The admin still shows the setting, but the platform drops it when a form is saved.
- These rules are enforced in the Worker on the plugin's `forms/create` and `forms/update` routes, the
  only ones that take form settings. A request it can't read is refused.
- AI connectors get MCP tools for forms (see "AI connectors" below): list, create and change
  forms, and read submissions. The same rules apply there, and connectors can't set the
  recipients, the webhook or the autoresponder; deleting forms, and changing, deleting or
  exporting submissions, stay in the admin.
- The plugin's visitor-facing texts (validation errors, "Submitting...", the fallback success
  and error messages) are in English for now; Swedish will come later. The submit button and
  confirmation message are set per form, so those can be Swedish. The notification email is
  English, like the admin.

## Feature packages

What only some sites need is a separate package, added to the site's config as an extension:

| Package                                   | What                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| [`@himlio/booking`](../booking/README.md) | Booking: services, staff and opening hours in the admin, a booking form for pages. |

```js
// astro.config.mjs
import { defineHimlioConfig } from '@himlio/site';
import booking from '@himlio/booking';

export default defineHimlioConfig({ himlio: { extensions: [booking()] } });
```

An extension (`HimlioExtension`, exported as a type from `@himlio/site`) may add EmDash plugins
(the platform keeps their MCP tools turned on), an Astro middleware module (after the
platform's, before the site's), a task on the platform's minute (`everyMinute`, a module whose
default export gets the EmDash runtime) and instructions for AI connectors. A feature package
imports EmDash through `@himlio/site/emdash*` and platform facts through `@himlio/site/runtime`,
so it follows the platform's EmDash version.

## Built in for every site

The platform's site plugin (`himlio-site`) adds these to every site, with no code in the site:

- **Business info for search engines.** On the home page, schema.org JSON-LD (`LocalBusiness`
  or the Company details' Business type) with the site title, tagline, logo, phone, email,
  address (Swedish postcodes are parsed) and the social profiles. Google uses it for the
  business's search result and map listing.
- **Visitor statistics.** Cloudflare Web Analytics, cookieless, on every public page when
  `himlio.json` has `analytics.cloudflare_token` (set by the platform).
- **No privacy policy.** The platform doesn't write or show one: each site has its own page,
  written for what it uses. [docs/personal-data.md](docs/personal-data.md) lists what the
  platform does with personal data, with a starting text in Swedish.
- **Form validation in the site's language.** Forms (and booking) use the browser's validation,
  whose messages follow the visitor's browser. A small script on every page replaces them with
  the site's language ("Fyll i det här fältet.", "Ange en giltig e-postadress."), and on a site
  that isn't English also the Forms plugin's own English texts (sending, errors, steps, the
  server's field errors).
- **llms.txt** at `/llms.txt`: a short Markdown summary for AI assistants that answer questions
  about the business (llmstxt.org): the site title and tagline, the Company details, the
  published pages and the latest news, in the site's language. Built from the admin; cached for
  an hour.
- **HSTS**: `Strict-Transport-Security: max-age=31536000` on every HTTPS response, per hostname.
- **Home-screen icon** (the web app manifest), with `himlio: { app: { icon, themeColor,
backgroundColor? } }` in `defineHimlioConfig()`: one square image in the repo (at least
  512×512, or an SVG) becomes the manifest's icons (192, 512, maskable), the Apple touch icon
  (on `backgroundColor`, white by default) and `/manifest.webmanifest` with the business name, and
  every page gets the links and `theme-color`. Added to a phone's home screen, the site shows its
  icon and name; Android's toolbar takes the colour. Made at build time (and by the dev server);
  a file of the site's own at those paths is an error. No service worker: nothing is cached
  offline, so visitors never see stale pages.
- **News.** The `posts` collection (title, excerpt, image, text), with URLs in the site's
  language: `newsPath()`, `postPath(slug)` (`/news/<slug>`, `/nyheter/<slug>`) and the RSS feed
  at `feedPath()`, which the platform serves. The site shows posts in its own design: a News
  section and a post page (the starter has both).

EmDash itself handles the favicon (Settings → General), the default share image for social
media (Settings → SEO), redirects, `sitemap.xml` and `robots.txt`.

## Extension points

This table is the whole public API. A breaking change to it is a major version.

| Need                               | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Own integrations and Astro options | `defineHimlioConfig({ integrations, vite, image, ... })`. The platform's adapter, output, session, site URL and dev port win.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Own middleware                     | `src/middleware.ts` (plain Astro). The platform's middleware is registered by `defineHimlioConfig()` and runs first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Page caching                       | `himlio: { cache: true }` and Astro's `routeRules`: see "Page caching".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Image resizing                     | `himlio: { images: true }`: see "Page caching".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Feature packages                   | `defineHimlioConfig({ himlio: { extensions: [booking()] } })`: see "Feature packages".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Own scheduled work                 | `defineHimlioConfig({ himlio: { crons: { '0 3 * * *': './src/cron/nightly.ts' } } })`. The module's default export is `(controller, env, ctx) => void \| Promise<void>`. At most 2; UTC; only `*`, numbers, `a-b`, `*/n`, `a,b`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Own content model                  | `himlio: { modelMigrations: 'src/model-migrations' }`: `NNNN_name.json`, partial EmDash seeds (`blockTypes`, `collections`, `content`). Applied once per site, in the background after the first request after a deploy, in EmDash's "skip" mode: what exists is kept; new block types, collections, entries, and new fields on existing collections are created. A field's type can't be changed this way (EmDash forbids e.g. `portableText` → `blocks`). `relabel: [{ collection, field?, label: ["from", "to"] }]` renames a collection (`label`, `labelSingular`, `description`) or field (`label`) while it still has the old label. `allowBlockTypes: [{ collection, field, add: ["block_type"] }]` adds block types to a blocks field's allowed list (a new section type on `pages.content`); it only adds. `addBlockFields: [{ blockType, fields: [...] }]` adds optional fields to an existing block type, e.g. a `layout` select for a design variant ([docs/design.md](docs/design.md)); fields it has already are kept. A collection's `urlPattern` may be given per language, `{ "en": "/news/{slug}", "sv": "/nyheter/{slug}" }`: the site's `locale` picks one (`en` when its language has none), so URLs are in the site's language. Append-only. |
| Own Durable Objects                | `himlio: { durableObjects: [{ binding: 'COUNTER', className: 'Counter' }] }`, and `src/worker.ts` that exports the class and re-exports the platform Worker: `export { default, EmDashRoom, EmDashRoomSite, PluginBridge } from '@himlio/site/worker';`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Own D1 tables                      | `migrations/0100_name.sql` and up (0001–0099 are the platform's). Merged into the build.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Own API routes                     | `src/pages/api/*.ts` (plain Astro). Decide about access for each.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Own vars                           | `himlio: { vars: { NAME: 'value' } }`. Plain text, not secrets.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

Reserved binding names: `DB`, `MEDIA`, `EMAIL`, `HIMLIO_SLUG`, `ASSETS`, `EMDASH_ROOMS`, `TURNSTILE_SECRET`.

## Page caching and images

**Page caching** (`himlio: { cache: true }`) puts Cloudflare's Workers Cache in front of the
site: a cached page is answered without running the Worker or reading the database. It uses
Astro's route cache with `cacheCloudflare()`, so EmDash's own invalidation applies: publishing,
unpublishing or deleting an entry purges the pages tagged with its collection and id, and saving
settings or a menu purges the pages that show them. Responses for signed-in editors, previews
and edit mode are never cached (EmDash), and 404s are kept at most a minute.

The site decides what is cached, in `routeRules` next to `himlio` in `defineHimlioConfig()`:
one rule per public route, with `maxAge`, `swr` and **the collections the route's pages show**:

```js
routeRules: {
  '/': { maxAge: 3600, swr: 86400, tags: ['pages', 'posts', 'company'] },
  '/[slug]': { maxAge: 3600, swr: 86400, tags: ['pages', 'posts', 'company'] },
  '/[section]/[slug]': { maxAge: 3600, swr: 86400, tags: ['posts', 'company'] },
},
```

The tags must include every collection a page renders anywhere, the layout and sections too
(`company` for the contact details in the footer, `posts` for a News section). Astro sends the
cache headers when the page starts streaming, so `Astro.cache.set()` from a layout or component
comes too late to add tags. Never use a rule like `/[...path]`: it would also match `/_emdash`.
`astro dev` never caches; check the headers (`Cloudflare-CDN-Cache-Control`, `Cache-Tag`) with
`astro build` and `astro preview`.

**Image resizing** (`himlio: { images: true }`): EmDash's `<Image>` and images in rich text are
resized and re-encoded (WebP/AVIF) by Cloudflare's Images binding, from the original in R2, at
the sizes `sizes` and the layout ask for. Without the binding at runtime the original is served,
so nothing breaks. The platform allows the site's own host (`url` in `himlio.json`) and
`localhost` in `image.domains`, since EmDash only resizes absolute media URLs on an allowed host.
Resized images stay in the Workers Cache for a day (a new upload has a new URL). Cloudflare bills unique transformations per month (5,000 included per
account, then $0.50 per 1,000).

Both need the platform's release at `himlio-infrastructure` adddf05 or later, which accepts
`cache` and `images` in the build artifact.

## `himlio-site` command

| Command                                            | What                                                                                                                                                                                                                                                                  |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `himlio-site dev`                                  | Apply D1 migrations to the local database, then `astro dev`.                                                                                                                                                                                                          |
| `himlio-site build`                                | `astro build`, then the `himlio-build/` artifact the platform releases ([docs/build-artifact.md](docs/build-artifact.md)).                                                                                                                                            |
| `himlio-site fixtures [--empty]`                   | Sample content on the local dev server, or the empty state, and the block gallery `/block-gallery` (every section type with all fields, only the required ones, and each select option). Refuses servers that aren't this checkout's.                                 |
| `himlio-site screenshots [--out dir] [/path ...]`  | Full-page screenshots in light, dark and mobile. Scrolls through each page first, so scroll effects show.                                                                                                                                                             |
| `himlio-site import [file]`                        | The site's content from a file (`content/site.json`: pages, news, company details, settings, menus, images) into the local dev server, checked against the content model ([docs/content-file.md](docs/content-file.md)). Refuses servers that aren't this checkout's. |
| `himlio-site video [--out dir] [/path ...]`        | A screen recording of the local dev server, desktop and mobile (`video/desktop.webm`, `video/mobile.webm`): each page scrolled at a reading pace. Without paths, the home page and the pages its header links to.                                                     |
| `himlio-site old-urls <old site>`                  | Every URL of an old website (its sitemap, or a file of URLs) tried on the local dev server; for the ones that would be 404, a `redirects` block for `astro.config.mjs` with a guessed target to check. For moving a site to Himlio without breaking links.            |
| `himlio-site install-browsers`, `himlio-site port` | For CI.                                                                                                                                                                                                                                                               |

CI: a site's `.github/workflows/ci.yml` calls the reusable workflow
`Walter-Co-AB/himlio-site/.github/workflows/build.yml@vX.Y.Z` (same version as the package).

## AI connectors (MCP)

Connectors authorised over OAuth (Claude's custom connector, the EmDash CLI) may get every scope
but `admin` (users, roles, plugin installs) and `transfer:*` (exporting the whole site):
`content:read/write`, `media:read/write`, `taxonomies:manage`, `menus:manage`,
`schema:read/write`, `settings:read/manage`, `mcp:tools` and `mcp:tools:<plugin>`. What a token
can do is still capped by the signing-in user's role. The Worker rewrites the requested scopes,
and enforces:

- **Settings**: everything but the site URL (passkeys and the connector itself depend on it): a
  write with `url`, over MCP (`settings_update`) or REST, is refused. Title, tagline, logo,
  staging/noindex, SEO and social are the customer's. The 404 log (visitor IP addresses) and the
  settings sub-routes (email, domain, backups) stay closed to connector tokens.
- **Schema**: `schema:write` can create, change and **delete** collections and fields, and
  deleting a field or collection deletes its content. There is no undo in EmDash; the recovery
  path is D1 Time Travel (ask Walter & Co, within 30 days). Model migrations don't fight such
  changes: each runs once per site, in skip mode, so a field or collection a connector removed
  later is not recreated, and `relabel` only changes a label that still has its old value.
- **Forms** (MCP tools of the Forms plugin, scope `mcp:tools:emdash-forms` or `mcp:tools`; the
  platform keeps them turned on): `emdash-forms__list_forms`, `__create_form` and `__update_form`
  (fields, labels, button, confirmation message, retention, status; admins only, like the form
  builder), `__list_submissions` (per form, paged) and `__get_submission` (editors and up). The
  forms rules above apply; recipients, webhook and autoresponder can't be set; nothing deletes
  or exports. Submissions are personal data, and the instructions say so.
- **Feature packages** document their own tools (booking: the `@himlio/booking` README); the
  platform keeps them turned on.

On connect, connectors receive instructions, among them: **when changing a published item with
`content_update`, pass `status: "published"` (or call `content_publish`)**, or the change may
stay a draft and not show on the site.

## Licence

MIT. The licence covers the code, not the Himlio name or logo.
