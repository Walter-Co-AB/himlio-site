# The content file (`himlio-site import`)

A site's content as a file in its repo, `content/site.json`: pages built from sections, news,
company details, settings and menus. `himlio-site import` loads it into the local dev site.
Use it to build a site from a business's existing website (a prospect, before there is any
deployed site), or to keep a site's starting content in one reviewable place.

```sh
npx himlio-site import                      # content/site.json
npx himlio-site import content/other.json   # another file
```

It only runs against this repo's own `astro dev` server. It creates or updates what the file
names and publishes it; what the file doesn't name is left alone. Run it again after changing
the file. Images are paths relative to the file (`content/media/`), uploaded to the media
library once per run.

The import checks the file against the site's content model: an unknown section type, field
or select option, or a missing required field, stops it with the path of the mistake
(`pages.home.content[2] marketing_team.members[0]: no field "title"`). The section types and
their fields are the site's own: `seed/seed.json` and `src/model-migrations/`, or
`/block-gallery` after `npm run fixtures`.

## Format

```json
{
  "settings": {
    "tagline": "Klippning och färg i centrala Teststad",
    "social": { "instagram": "salongtest", "facebook": "salongtest" },
    "logo": { "file": "media/logo.svg", "alt": "Salong Test" }
  },
  "company": {
    "phone": "08-123 45 67",
    "email": "hej@salongtest.se",
    "address": "Storgatan 1\n111 22 Teststad",
    "opening_hours": "Mån–fre 10–18\nLör 10–14",
    "business_type": "HairSalon"
  },
  "posts": {
    "jul-oppettider": {
      "title": "Våra öppettider i jul",
      "excerpt": "Vi har stängt 24–26 december.",
      "image": { "file": "media/salongen.jpg", "alt": "Salongen" },
      "content": "Vi har stängt 24–26 december.\n\n## Boka i tid\n\n- Klippning\n- Färg"
    }
  },
  "pages": {
    "home": {
      "title": "Start",
      "content": [
        {
          "_type": "marketing_hero",
          "headline": "Salong Test",
          "subheadline": "Klippning och färg sedan 1998.",
          "primary_cta_label": "Boka tid",
          "primary_cta_url": "/kontakt",
          "image": { "file": "media/salongen.jpg", "alt": "Salongen inifrån" }
        },
        {
          "_type": "marketing_team",
          "headline": "Vi som jobbar här",
          "members": [{ "name": "Anna", "role": "Frisör", "photo": { "file": "media/anna.jpg" } }]
        }
      ]
    },
    "om-oss": {
      "title": "Om oss",
      "draft": true,
      "content": [
        { "_type": "marketing_text", "headline": "Om salongen", "body": "Vi öppnade 1998." }
      ]
    }
  },
  "menus": {
    "primary": [
      { "label": "Start", "url": "/" },
      { "label": "Om oss", "url": "/om-oss" }
    ]
  }
}
```

| Key           | What                                                                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings`    | Site settings as the admin has them: `title`, `tagline`, `social` (usernames or URLs), `logo`, `favicon`, `seo.defaultOgImage` (images as below).                            |
| `company`     | Company details (the platform's `company` collection): `phone`, `email`, `address`, `org_number`, `opening_hours`, `business_type`. Give every field; it replaces the entry. |
| `posts`       | News posts by slug: `title`, `excerpt`, `image`, `content`.                                                                                                                  |
| `pages`       | Pages by slug (`home` is the start page in the starter): `title` and `content`, a list of sections, each with `_type` and its fields.                                        |
| `collections` | Entries of the site's own collections: `{ "<collection>": { "<slug>": { ...fields } } }`.                                                                                    |
| `menus`       | Menus by name (`primary`, and the starter's `footer_product`, `footer_company`, `footer_support`): a list of `{ label, url }`. Replaces the menu's items.                    |

Any entry may have `"draft": true`: it is saved but not published.

Values:

- **Images**: `{ "file": "media/name.jpg", "alt": "What it shows" }` (JPEG, PNG, WebP, GIF,
  AVIF, SVG). Always write the alt text, in the site's language; leave it empty only for
  decoration.
- **Rich text** (a `portableText` field, such as a Text section's `body` or a post's
  `content`): a string. Paragraphs are separated by a blank line; `## ` and `### ` start
  headings, `- ` and `1. ` lists; `**bold**`, `*italic*` and `[links](/path)` inside.
- **Lists** (repeater fields such as Team's `members`): a list of objects with their fields.
- Slugs: lower case ASCII with hyphens (`jul-oppettider`, not `julöppettider`).

Text the site shows is in the site's language; slugs follow it (`om-oss`, `kontakt`).
