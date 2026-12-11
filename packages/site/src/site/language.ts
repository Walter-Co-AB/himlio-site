// The language of the site's visitor text the platform writes (validation messages), from
// himlio.json `locale`: "sv", "sv-SE" → Swedish; anything else → English. Pure.
export type Lang = 'en' | 'sv';

/** The language for a locale: "sv", "sv-SE" → sv; anything else → en. */
export const language = (locale?: string | null): Lang =>
  locale?.toLowerCase().startsWith('sv') ? 'sv' : 'en';
