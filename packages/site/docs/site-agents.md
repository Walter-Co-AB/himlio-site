# Working on a Himlio site

Rules for AI coding tools (Claude Code, Codex, Cursor, Copilot and others) and for people working
on a Himlio site, the website platform from Walter & Co AB. They ship with `@himlio/site`
(`node_modules/@himlio/site/docs/site-agents.md`) and update with it; the site's own `AGENTS.md`
points here and adds notes that only apply to that site. Where the two differ, the site's notes
win for that site.

Paths below are those of sites made from the Himlio starter; an older site may have its files
elsewhere. Look at the repo before assuming.

## Stack

- [EmDash](https://github.com/emdash-cms/emdash) (an Astro CMS) on Cloudflare Workers for
  Platforms, through the package **`@himlio/site`**. It brings EmDash, the Cloudflare adapter,
  sessions, email, the Worker, forms, news, the content model's platform part, the build and
  these rules. Features only some sites have are separate packages (booking: `@himlio/booking`),
  added as extensions in `astro.config.mjs`; each has its own README. Its README (`node_modules/@himlio/site/README.md`) documents everything it offers;
  its release notes are `node_modules/@himlio/site/CHANGELOG.md`.
- The site's repo holds the site's own code: design, pages, components and, if needed, its own
  API routes, tables, crons and content model. It was created from the Himlio starter once and is
  never synced; the platform reaches it only as `@himlio/site` version updates.
- Import EmDash through the package: `@himlio/site/emdash`, `@himlio/site/emdash/ui`, `/page`
  and `/runtime`, never `emdash` directly, so the site uses the EmDash version the platform pins.
- Admin at `/_emdash/admin`, in English (like EmDash, its plugins and the code). Content and
  users in D1 (`DB`), media in R2 (`MEDIA`).

## Language

The site's language is `locale` in `himlio.json` (`sv` on most sites). In that language: the
content, page URLs (page slugs) and the interface text visitors read. Interface text comes from
`src/utils/strings.ts` (`localized()` from `@himlio/site/runtime`, one object per language),
never written into markup. The platform's own text (and booking's) follows `locale` by itself.

Everything else is English: code, comments, commits, docs, text only editors see, and names
inside the CMS that aren't URLs (block types, fields, select options, entry and form slugs, form
names, form field names).

## What's where

| What                                                                      | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content                                                                   | In the admin. Pages are in `pages`: each page is a list of sections (EmDash block types); the home page is the page with slug `home`.                                                                                                                                                                                                                                                                                                                     |
| Forms                                                                     | In the admin under Forms (submissions too). On a page: a Contact form section (`marketing_form`) where the site has one, or a Form block in a Text section; outside content, `<Form id="slug" />` from `@himlio/site/forms`.                                                                                                                                                                                                                              |
| Booking                                                                   | Only with `@himlio/booking` (an extension in `astro.config.mjs`; its README). In the admin under Booking. On a page: a Booking section (`marketing_booking`) where the site has one, or a Booking block; outside content, `<Booking />`.                                                                                                                                                                                                                  |
| News                                                                      | In the admin under News (`posts`, on every site): posts at `/news/<slug>` (`/nyheter/<slug>` on a Swedish site; `postPath()`), the feed at `/news/rss.xml` (`feedPath()`, served by the platform). Showing posts is the site's: a News section (`marketing_posts`), a post page (`src/pages/[section]/[slug].astro` in the starter) and a listing at `/news` (`/nyheter`): a page with that slug, or else the starter's built-in one (`NewsIndex.astro`). |
| Site description                                                          | In the admin: Settings → General → Tagline. Read it with `siteDescription()`.                                                                                                                                                                                                                                                                                                                                                                             |
| Contact details                                                           | In the admin: the one entry `company-details` in Company details (`company`). Read them with `contactDetails()`. Give the full address, postcode and city on the last line (`Gatan 1` / `123 45 Stockholm`): the business info for search engines uses it as written.                                                                                                                                                                                     |
| Social links                                                              | In the admin: Settings → Social (a username or the profile URL). Read them with `socialLinks()`; the footer shows them.                                                                                                                                                                                                                                                                                                                                   |
| Favicon, share image                                                      | In the admin: Settings → General (favicon) and Settings → SEO (default image when a page is shared on social media). EmDash adds them to every page.                                                                                                                                                                                                                                                                                                      |
| Home-screen icon                                                          | `app` in `astro.config.mjs` (`icon`: a square image in `src/assets/`, `themeColor`): the manifest, icons and theme colour on every page. The starter has a placeholder icon: replace it with the customer's.                                                                                                                                                                                                                                              |
| Business info for search engines                                          | Automatic on the home page, from the site settings and Company details (set its Business type). Nothing to build.                                                                                                                                                                                                                                                                                                                                         |
| Privacy policy                                                            | The site's own page, `/integritetspolicy` (`/privacy-policy`), written for what the site uses from `node_modules/@himlio/site/docs/personal-data.md`; the company reads it before it is published. The footer links to it. Required on every site that has forms or booking.                                                                                                                                                                              |
| Visitor statistics                                                        | Cloudflare Web Analytics, cookieless, turned on by the platform. Add no other analytics without asking.                                                                                                                                                                                                                                                                                                                                                   |
| Design                                                                    | **Read `node_modules/@himlio/site/docs/design.md` first.** `src/styles/` (`theme.css` tokens, `global.css` building blocks, `forms.css`), `src/components/` (one component per block type in `blocks/`), `src/layouts/`, `public/`                                                                                                                                                                                                                        |
| Interface text                                                            | `src/utils/strings.ts`, one object per language                                                                                                                                                                                                                                                                                                                                                                                                           |
| Pages                                                                     | `src/pages/`                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Astro config                                                              | `astro.config.mjs`: the site's integrations and options, in `defineHimlioConfig()`                                                                                                                                                                                                                                                                                                                                                                        |
| Own middleware, API routes, tables, crons, content model, Durable Objects | "Extension points" in the `@himlio/site` README. Tables: `migrations/0100_*.sql` and up; content model: `src/model-migrations/`.                                                                                                                                                                                                                                                                                                                          |
| Page caching                                                              | `cache: true` and `routeRules` in `astro.config.mjs`: one rule per public route (`maxAge`, `swr`). Any edit in the admin purges every cached page, so no tags needed. A new public route gets a rule; a route whose response depends on the visitor (cookies, query strings) gets none. `astro dev` never caches.                                                                                                                                         |
| Platform facts                                                            | `himlio.json`: slug, name, locale, URL, email sender, form recipients. Written by the platform (Terraform) and overwritten on every apply; never edit it.                                                                                                                                                                                                                                                                                                 |
| CI                                                                        | `.github/workflows/ci.yml` calls the platform's build workflow. Keep its version equal to `@himlio/site` in `package.json`.                                                                                                                                                                                                                                                                                                                               |

## Build it the EmDash way

The design guide, `node_modules/@himlio/site/docs/design.md`, says how. In short:

- **The content model is the contract, the design is free.** A page's `content` is a list of
  block types (`marketing_hero`, `marketing_text`, ...) that customers and their AI connector
  edit. Restyle or rewrite any section component, header or footer freely; never put copy in
  `.astro` files.
- **Same content, different look: a variant field** (a `layout` select), added with
  `addBlockFields` in a content-model migration.
- **Different content: a new block type**: a component in `src/components/blocks/`, registered
  where the site lists its block components, the block type in a migration (`blockTypes`, plus
  `allowBlockTypes` to allow it in `pages.content`), in `seed/seed.json` and in
  `emdash-env.d.ts`.
- **Look at every section after a change:** `npm run fixtures` makes the block gallery
  (`/block-gallery`): every section type with all fields, only the required ones and each
  variant.
- **Style through tokens**; colours use `light-dark()` for dark mode.
- **Don't port other themes** (AstroWind, AstroDeck and the like); they put content in code.
  Take the look, rebuild it with blocks and tokens.
- **Look it up before inventing a pattern:** EmDash's docs MCP (`https://docs.emdashcms.com/mcp`)
  and EmDash's agent skills and templates.

## Rules

1. **`npm run verify` must pass** before you commit (format, type check, build).
2. **Work on a branch.** A push to `main` is released automatically once CI is green. Look at
   the **screenshots** artifact on every pull request before merging a design change.
3. **No secrets in git.** Customers may have write access to the repo. Never write keys, tokens
   or passwords into code or config. `.dev.vars` is for local values and is ignored.
4. **Only the bindings the platform provides** (`DB`, `MEDIA`, `EMAIL`, `HIMLIO_SLUG`) plus what
   `defineHimlioConfig({ himlio: ... })` declares. No KV, queues or service bindings; the build
   fails on them. Ask Walter & Co if you need one.
5. **Parameterised SQL only.** `env.DB.prepare('... WHERE id = ?').bind(id)`.
6. **Migrations are append-only**, D1 and content model alike. Never edit one that has been
   released.
7. **Every route needs a decision about access.** Public endpoints need input validation with
   length limits and abuse protection. Anything non-public must check the EmDash session.
8. **Privacy (GDPR).** No third-party fonts, analytics, trackers or embeds without asking.
   Fonts are self-hosted via `@fontsource` (not Astro's Google font provider). Store only the
   personal data a feature needs.
9. **Honest content.** No invented text, testimonials, customers or numbers. Testimonials,
   pricing, logos and stats sections are for the customer's real ones only.
10. **Keep it simple.** Prefer plain Astro and CSS. Ask before adding a framework or library.
11. **Platform changes go to `@himlio/site`**, not into the site. Don't copy platform code into
    the site to change it; ask for an extension point or a fix in `Walter-Co-AB/himlio-site`.
    The same goes for these rules: a rule every site should follow belongs here, not in one
    site's `AGENTS.md`.
12. **Import `@himlio/site` only through its entry points** (the "Entry points" table in its
    README). The other paths it exports are for the platform and change without notice.

## Updating `@himlio/site`

1. Read `CHANGELOG.md` in the package (or on GitHub) for every version since the site's: each
   says what sites need to do, usually nothing.
2. Change `@himlio/site` in `package.json` and `build.yml@vX.Y.Z` in `.github/workflows/ci.yml`
   to the same version, then `npm install`. A version can take a few minutes to reach the npm
   registry after it is published (`E404` / `ETARGET` until then): wait and retry.
3. Do the steps the release notes list. "Optional" ones (a new section type, a fix to a starter
   component the site still uses) are up to the site; see "Picking up starter changes".
4. `npm run verify`, then `npm run dev`, `npm run fixtures` and look at the pages and the block
   gallery. Content-model migrations run by themselves on the first request.

## Starting from an existing website

When a site is built for a business that has a website already (a prospect we pitch to, or a
customer moving to Himlio), its content comes from there. Work in this order:

1. **Study the current site.** Download its public pages into `research/` (ignored by git,
   never committed): `wget --mirror --convert-links --adjust-extension --page-requisites
--no-parent --wait=1 --random-wait -e robots=on <url>`, or fetch the pages one by one.
   Few requests, robots.txt followed, nothing behind a login.
2. **Write `research/notes.md`**: what the business does, its services and prices, opening
   hours, contact details, address, tone of voice, the pages it has, and what doesn't work on
   the site today (mobile, speed, booking, outdated text). This is what a pitch is built on.
3. **Write the content file**, `content/site.json` ([docs/content-file.md](content-file.md)):
   their real texts, fitted to the site's sections, in the site's language. Improve structure
   and wording, but invent nothing (rule 9): no services, prices, quotes or numbers that the
   current site doesn't state. Images they own go to `content/media/` with alt text.
4. **Leave out personal data you don't need.** Staff names and photos only where the current
   site shows them publicly, and for a prospect, preferably not at all.
5. **Design it** (the design guide), then `npm run dev` and `npx himlio-site import`.
6. **Show it**: `npx himlio-site video` records desktop and mobile into `video/` (ignored by
   git); `npm run screenshots` for stills.
7. **Keep the old URLs working** before the new site replaces the old one on the same domain:
   `npx himlio-site old-urls <old site>` reads its sitemap, tries every old URL on the local
   site and prints a `redirects` block for the ones that would be 404. Check each target (it is
   a guess) and put it in `astro.config.mjs` (`redirects`, Astro's own: permanent 301s,
   versioned with the site). Run it again until nothing is 404.

A prospect's repo holds another business's content without an agreement: keep it private and
take nothing from it outside the repo. If they say no, the repo is archived or deleted.

## Picking up starter changes

New sections and fixes to starter components reach a site only when it copies them: the site
owns its copy of the starter, and the release notes list starter changes under "Optional".

- The starter for a version is `starter/` in `Walter-Co-AB/himlio-site` at the tag `vX.Y.Z`,
  e.g. https://github.com/Walter-Co-AB/himlio-site/tree/v1.18.0/starter.
- See everything that changed in it between two versions, starter only:
  `gh api repos/Walter-Co-AB/himlio-site/compare/v1.14.1...v1.18.0 --jq '.files[] | select(.filename | startswith("starter/")) | .filename'`,
  then read a file with
  `gh api 'repos/Walter-Co-AB/himlio-site/contents/starter/src/components/blocks/Gallery.astro?ref=v1.18.0' --jq .content | base64 -d`.
- Take only what the site wants, then make it the site's: restyle it to the site's design,
  renumber content-model migrations after the site's own (never edit one the site has
  released), and look at it in the block gallery (`npm run fixtures`).
- Never copy the whole starter over the site, and never import from it.

## Changing content over an AI connector (MCP)

When you change a **published** item with `content_update` (contact details, a page), pass
`status: "published"` or call `content_publish` afterwards. Otherwise the change can stay a
draft and not show on the site. The contact details are the one entry `company-details` in
`company`: `content_get` it, then `content_update` with its `_rev`. Connectors can also change
the content model, the site settings (not the site URL), forms and booking, and read form
submissions and bookings; see "AI connectors" in the `@himlio/site` README.

## Working alongside other agents

- **Your dev server, your port.** `npm run dev` uses the site's fixed port (`npx himlio-site
port`) and fails if it is taken; find out who holds it rather than changing it. Before sending
  requests to a local server, check it is yours (`npx astro dev status`). Never send requests,
  especially writes, to a server you didn't start.
- **Stay in your own checkout.** Run git only in your repo. Merge with
  `gh pr merge <n> -R <owner>/<repo> --squash`; `--delete-branch` only from your own checkout.
- **Hand over with commit hashes** when you ask another agent to review or sync something.

## Commands

```sh
npm install
npm run dev            # the site's port, admin at /_emdash/admin
npm run verify         # format, type check, build (what CI runs)
npm run fixtures       # sample content and the block gallery (-- --empty for the empty state)
npm run screenshots    # screenshots of the local dev server into screenshots/
npx himlio-site import # content/site.json into the local dev server (docs/content-file.md)
npx himlio-site video  # a screen recording, desktop and mobile, into video/
```
