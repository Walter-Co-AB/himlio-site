# Changelog

What changed in each version of `@himlio/site`, and under "Sites" what a site needs to do when
it updates (see "Updating `@himlio/site`" in `docs/site-agents.md`). **Required** steps must be
done with the update; **Optional** ones are up to the site, usually because they concern code
the site owns (copied from the starter once). Starter changes are listed so a site can pick them
up; they never reach a site by themselves.

Format, which tools parse (the platform's upgrade pull requests): one `## X.Y.Z` heading per
version, newest first, each with a `### Sites` subsection.

## 1.21.0

- `himlio-site import [content/site.json]`: a site's content from a file in its repo into the
  local dev server: settings, company details, news, pages built from sections, the site's own
  collections, menus, and images from `content/media/`. Rich text is written as plain text
  (paragraphs, `##` headings, lists, bold, links). Checked against the site's content model
  before anything is written, with the path of any mistake. Format: `docs/content-file.md`.
- `himlio-site video [/path ...]`: a screen recording of the local site, desktop and mobile,
  each page scrolled at a reading pace, into `video/`.
- Site rules: "Starting from an existing website", how to study a business's current site and
  build theirs from it (a prospect, or a customer moving to Himlio).
- `himlio-site fixtures` shares its EmDash client with `import` (`cli/local-site.mjs`); it
  works as before.

### Sites

- **Optional** (starter change): add `video/` and `research/` to `.gitignore`, so recordings
  and downloaded copies of a current site are never committed.

## 1.20.0

- News has a listing before anyone makes one: in the starter, `/news` (`/nyheter`) shows every
  post, newest first, with the feed link, when no page has that slug. A page the customer makes
  at that slug (a News section set to "All") replaces it. The post page's "News" eyebrow links
  to it. Found on the platform's test site, where `/nyheter` was 404 while the feed worked.
- `himlio-site screenshots` includes the News listing and a post.

### Sites

- **Optional** (starter change): the built-in News listing. Sites that show News without a
  page at `/news` (`/nyheter`) should pick it up: add `src/components/NewsIndex.astro`, and in
  `src/pages/[slug].astro` render it when no page is found and the slug is `newsPath()`; link
  the post page's eyebrow to it. See "Picking up starter changes" in `docs/site-agents.md`.

## 1.19.2

- The public API is written down: the README's "Entry points" lists what a site may import from
  `@himlio/site`; the other exports (`/middleware`, `/forms/plugin`, `/site/astro`, ...) are
  internal and may change in any version. A test keeps the starter to the public ones.
- `docs/himlio-json.md`: the `himlio.json` format, what each key does when it is missing, and
  the rules for changing it (unknown keys are ignored; an invalid value fails the build).
- Site rule 12: import `@himlio/site` only through its entry points.

### Sites

Nothing. A site that imports an internal path (none known) should move to an entry point.

## 1.19.1

- Forms in the site's language: on a site that isn't English, the Forms plugin's own English
  texts are translated as they appear: "Submitting..." on the button, its error and success
  messages (including a lost connection), "Step 1 of 2", and the server's field errors such as
  "Telefon must be a valid phone number".

### Sites

Nothing.

## 1.19.0

- Form validation messages in the site's language: forms and booking used the browser's own
  messages, in the visitor's browser language ("Please fill out this field." on a Swedish
  site). The site plugin now sets them from `locale` (English or Swedish) when a field is
  invalid, and clears them when the visitor changes it.

### Sites

Nothing.

## 1.18.1

- Privacy policy: the spam protection paragraph names what uses Cloudflare Turnstile, booking
  (when the platform has set both keys), forms (an active form set to Turnstile) or both, and
  is left out when nothing does. Before, a site with Turnstile keys said its forms used it.

### Sites

Nothing.

## 1.18.0

- News is part of the platform: the `posts` collection on every site (platform migration
  `0005_news`, URLs in the site's language) and its RSS feed at `/news/rss.xml`
  (`/nyheter/rss.xml`), served by the platform. `newsPath()`, `postPath()` and `feedPath()` in
  `@himlio/site/runtime`. How posts look stays the site's: a News section and a post page.
- Site rules: "Picking up starter changes", where the starter for a version is and how to see
  what changed in it.
- Starter: the feed route is gone (the platform's now); post URLs from `@himlio/site/runtime`
  instead of `newsPath` in `strings.ts`.

### Sites

- Optional: to show posts, copy the News section and post page as listed under 1.17.0, without
  `rss.xml.ts` and the `newsPath` string: `src/utils/posts.ts` now re-exports the URLs from
  `@himlio/site/runtime`. A site that copied the 1.17.0 feed route can delete it; the platform
  answers that URL first.

## 1.17.1

- Privacy policy: the cookie example no longer assumes a light/dark switcher; form messages say
  when they are deleted (about N days after they arrive) when every active form has a
  retention, and the sentence reads better otherwise.
- Site rules: give the company's full address, postcode and city on the last line.

### Sites

Nothing. Check that Company details has the full address.

## 1.17.0

- Content-model migrations: a collection's `urlPattern` may be given per language
  (`{ "en": "/news/{slug}", "sv": "/nyheter/{slug}" }`), so URLs follow the site's `locale`.
- Fixtures: three sample posts on sites with a News collection (`posts`).
- Starter: News. The `posts` collection (title, excerpt, image, text; drafts, revisions,
  preview, SEO, search) with migration `0005_posts`; a News section (`marketing_posts`: the
  latest few with a link, or all with pages); the post page at `/news/<slug>` (`/nyheter/` on a
  Swedish site) with article metadata for search engines and social media; an RSS feed at
  `/news/rss.xml`. The Text section's rich-text styles moved to `global.css` so posts share
  them.

### Sites

- Optional: to have News, copy from the starter `0005_posts.json` (renumbered after the site's
  own migrations), `Posts.astro` and its registration, `src/pages/[section]/`,
  `src/utils/posts.ts`, the new keys in `strings.ts` (`newsPath` to `subscribe`), the
  `pageType`/`articleMeta` props in `Base.astro`, `absoluteImageUrl` exported from
  `src/utils/page.ts`, the rich-text styles in `global.css` (or the site's own), and
  `marketing_posts` in `seed/seed.json` and `emdash-env.d.ts`. Keep `newsPath` equal to the
  collection's `urlPattern`.

## 1.16.0

- Starter: three new section types for the businesses Himlio is for: Gallery
  (`marketing_gallery`: a portfolio or the premises, grid or masonry, each image opens large),
  Team (`marketing_team`: photo, name, role, a few words) and Location (`marketing_location`:
  address, opening hours, phone and email from Company details, how to get there, a "Get
  directions" link instead of an embedded map). Migration `0004_gallery_team_location`.

### Sites

- Optional: to have these sections, copy from the starter `Gallery.astro`, `Team.astro` and
  `Location.astro` in `src/components/blocks/`, their registration in `blocks/index.ts` and
  `MarketingBlocks.astro`, `initials()` in `src/utils/text.ts`, the new keys in
  `src/utils/strings.ts` (`openImage` to `getDirections`), the migration (renumbered after the
  site's own) and the three block types in `seed/seed.json` and `emdash-env.d.ts`. Then restyle
  them to the site's design and check them in the block gallery.

## 1.15.0

- A built-in site plugin (`himlio-site`) for what every site needs:
  - business info for search engines (schema.org JSON-LD) on the home page, from the site
    settings, Company details and social links;
  - Cloudflare Web Analytics (cookieless) when `himlio.json` has `analytics.cloudflare_token`;
  - the Privacy policy block (`himlio-privacy`): a policy in the site's language, generated
    from what the site uses (forms, booking, Turnstile, analytics).
- Platform migration 0004: Company details get a Business type, and the site gets the privacy
  policy page as a draft (`/integritetspolicy` or `/privacy-policy`) unless it has one.
- `socialLinks()` and `privacyPolicyPath()` in `@himlio/site/runtime`.
- Fixtures publish the privacy page and set placeholder social links; screenshots include the
  privacy page.
- Site rules: where social links, favicon, share image, privacy policy and statistics live; a
  new version can take a few minutes to reach npm.
- Starter: the footer shows the social links (Settings → Social) and links to the privacy
  policy once it is published; `/favicon.svg` until a favicon is set in Settings.

### Sites

- Required: read the draft privacy policy page with the company, add what else the company
  does with personal data around the block, and publish it. If the site already has its own
  policy page, the platform added no draft: add the Privacy policy block to it or keep it as
  it is.
- Optional: in the footer, show the social links and link to the privacy policy, as in the
  starter (`Base.astro`: `socialLinksFrom(settings.social)`, `privacyPolicyPath()`;
  `Footer.astro`; `strings.ts`: `followUs`, `privacyPolicy`). In `emdash-env.d.ts`, add
  `business_type` to `Company`.
- Optional, in the admin: Company details → Business type; Settings → Social; Settings →
  General → Favicon; Settings → SEO → default share image.

## 1.14.1

- The changelog's format is fixed for tools: `## X.Y.Z` per version with a `### Sites`
  subsection.

### Sites

Nothing.

## 1.14.0

- The rules for working on a site ship in the package: `docs/site-agents.md`. The starter's
  `AGENTS.md` imports them and keeps only notes about the site itself.
- This changelog, with what sites need to do per version.

### Sites

- Required: replace the rules in `AGENTS.md` with the import, keeping anything that is only
  about this site under "This site":

  ```md
  # AGENTS.md

  This site runs on Himlio, the website platform from Walter & Co AB. The rules for working on it
  ship with the platform package and update with it:

  @node_modules/@himlio/site/docs/site-agents.md

  If your tool doesn't follow `@` imports, read `node_modules/@himlio/site/docs/site-agents.md`
  first (it is there after `npm install`), and `node_modules/@himlio/site/docs/design.md` before
  any design work.

  ## This site

  - (notes that only apply to this site)
  ```

  `CLAUDE.md` stays `@AGENTS.md`.

## 1.13.0

- Code and names inside the CMS are English; only page URLs and what visitors read are in the
  site's language, `locale` in `himlio.json`. A missing `locale` now means English.
- Booking: everything visitors read (the form, errors, their emails, the link pages) follows
  `locale`, in English or Swedish. The customer's notifications stay English; the calendar
  feed is called "Bookings".
- `localized({ en, sv })` in `@himlio/site/runtime`: interface text by the site's language.
- Model migrations: `renameEntries`. Platform migration 0003 renames the company entry
  `foretagsuppgifter` to `company-details` (and its title while it is still the Swedish one).
- Fixtures: sample content in the site's language, English internal names (form `sample-form`).
- The build workflow's `screenshot-pages` defaults to the CLI's defaults (home, about, contact
  in the site's language, the block gallery, a missing page).
- Starter: written in English; interface text from `src/utils/strings.ts` (`en`, `sv`).

### Sites

- Required: anything in the site that names the entry `foretagsuppgifter` (docs, scripts) now
  says `company-details`. `contactDetails()` finds the entry either way.
- Optional: move interface text written into markup ("Meny", "Hoppa till innehållet", the 404
  page) to `src/utils/strings.ts` with `localized()`, as in the starter; make editor-only
  hints English.

## 1.12.1

- The block gallery is `/block-gallery`, with English titles and labels.

### Sites

Nothing.

## 1.12.0

- Design guide: `docs/design.md`.
- Model migrations: `addBlockFields` adds optional fields to an existing block type (a design
  variant such as a `layout` select), on new and deployed sites.
- Fixtures: the block gallery, every section type with all fields, only the required ones and
  each select option; screenshots include it.
- Starter: `Base.astro` split into `Header.astro`, `Footer.astro` and `src/styles/global.css`;
  Hero `layout` (`standard`, `cover`) with migration `0003_hero_layout`; headings hyphenate long
  words; a long pricing badge wraps.

### Sites

- Optional: in `global.css` (or the site's heading styles), `hyphens: auto` and
  `overflow-wrap: anywhere` on `h1`–`h6`; in `Pricing.astro`, let `.plan__badge` wrap (no
  `white-space: nowrap`, `min-height` instead of `height`). Check with the block gallery.

## 1.11.0

- Booking for salons, tattoo studios and the like: staff and resources, prices, request mode,
  questions, cancellation deadline, rebooking, Turnstile one-step booking.

### Sites

Nothing. Turnstile turns on when the platform sets its keys.

## 1.10.0

- Visitors' booking emails get Reply-To from `himlio.json` `email.reply_to`.

### Sites

Nothing.

## 1.9.0

- Booking (`himlio-booking`): services, opening hours, email confirmation, calendars.
- Starter: a Booking section (`marketing_booking`, `BookingSection.astro`, migration
  `0002_booking_section`).

### Sites

- Optional: to place booking in its own section, copy `BookingSection.astro`, its registration
  in `blocks/index.ts` and `MarketingBlocks.astro`, the migration and the seed entry from the
  starter. Without it, booking can be placed as a Booking block in a Text section.

## Earlier versions

Versions 1.8.0 and earlier: see the git history of `Walter-Co-AB/himlio-site`.
