# AGENTS.md

Rules for AI coding tools and people working on the Himlio platform repo.

## Layout

- `packages/site`: `@himlio/site`, published to npm. TypeScript in `src/` (compiled to `dist/`
  with `tsc`), the `himlio-site` command in `cli/` (plain ESM), platform D1 migrations in
  `migrations/` (0001–0099), platform content-model migrations in `model-migrations/`, tests in
  `test/` (against `dist/`). Its README is the public documentation.
- `packages/booking`: `@himlio/booking`, published to npm: booking, a feature package (a platform
  extension a site adds in its config). Same layout as `packages/site`; `site/` holds the files a
  site copies in (section component, model migration, CSS).
- `packages/site/docs/site-agents.md`: the rules for working on a site. Sites' `AGENTS.md`
  imports it, so a rule for every site goes there, not into the starter's `AGENTS.md`.
- `starter/`: the design new sites start from: EmDash's marketing template (block-type pages)
  adapted to Himlio, consuming the package through the npm workspace. `starter/UPSTREAM.md` lists
  the EmDash version it follows and every Himlio change; keep `src/` close to upstream. (Sites own
  their copy and change it freely; `packages/site/docs/design.md` is the design guide they follow.)
  Infra copies it once per new site, at the tag of the latest `@himlio/site`, and never syncs it,
  so it must be a complete site on its own, and its `@himlio/site` version and `build.yml@vX.Y.Z`
  must equal the package version (a test checks).
- `.github/workflows/build.yml`: the reusable workflow sites call. `ci.yml` runs it on the
  starter, against the package in the same commit.

## Rules

1. **`npm run verify` must pass** before you commit.
2. **The public API is what `packages/site/README.md` documents for sites:** the entry points,
   the runtime helpers, the extension-point table and the build, plus the `himlio.json` format
   (`packages/site/docs/himlio-json.md`). A breaking change to any of it is a major version. A
   new export is internal or public by its place in the "Entry points" section (a test checks).
3. **Migrations are append-only**, D1 (`packages/site/migrations/00NN_*.sql`) and content model
   (`packages/site/model-migrations/NNNN_*.json`) alike.
4. **No secrets in git.** The repo is public.
5. **`@himlio/site` is what every site needs.** Hosting, the content model's shared part, forms,
   news, company details, the build and the rules. A feature only some sites use is its own
   package in `packages/<name>` (like `packages/booking`), added by a site as an extension
   (`HimlioExtension`). Feature packages use only `@himlio/site`'s public entry points
   (`@himlio/site/emdash*` for EmDash), so they follow the platform's EmDash version.
6. **Pin what sites depend on:** EmDash and `@emdash-cms/cloudflare` exactly, actions by commit
   SHA, new npm packages at a version at least 7 days old.
7. **Releases happen on merge.** In the pull request, bump `packages/site/package.json`, add
   its entry to `packages/site/CHANGELOG.md` (`## X.Y.Z` with a `### Sites` subsection: infra's
   upgrade pull requests parse it) and set the starter's `build.yml@vX.Y.Z` and `@himlio/site` to
   the same version (a test checks). A feature package is released the same way with its own
   version and CHANGELOG (`packages/booking/package.json`). Merging to `main` runs `publish.yml`:
   each package whose version is not on npm yet is built, tested, published with npm Trusted
   Publishing and tagged on that commit (`vX.Y.Z` for `@himlio/site`, `booking-vX.Y.Z` for
   `@himlio/booking`). A merge without a version bump releases nothing. Never push tags or
   publish by hand.

## Working alongside other agents

Several agents work on Himlio at once (this repo, each `site-*`, the infrastructure). Use your
own dev port and check a server is yours before sending requests (`npx astro dev status`); run
git only in your own checkout; merge with `gh pr merge <n> -R Walter-Co-AB/<repo> --squash`;
hand over with commit hashes.
