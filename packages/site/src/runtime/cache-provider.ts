// The route cache provider for page caching (himlio({ cache })): Cloudflare's own
// (`@astrojs/cloudflare/cache/provider`), plus one tag on every cached page, which every purge
// also purges. EmDash purges by what changed (a collection, an entry, settings, a menu), and a
// page is only purged when it carries that tag. Tags added after the page starts streaming (a
// layout's or section's) never reach the cache, so a route rule that didn't name every
// collection its pages show left them stale for up to a day after an edit. With this,
// any edit purges every page: on a site of a few dozen pages that costs one render each, and the
// site's route rules need lifetimes only. Internal: loaded by Astro through `cache.provider`.
import cloudflare from '@astrojs/cloudflare/cache/provider';
import type { CacheProvider, CacheProviderFactory } from 'astro';

/** On every page cached through the platform, and purged with every invalidation. */
export const SITE_TAG = 'himlio:site';

/** Adds SITE_TAG to the Cache-Tag header the inner provider sets. */
export function withSiteTag(headers: Headers): Headers {
  const tags = (headers.get('Cache-Tag') ?? '').split(',').filter(Boolean);
  if (!tags.includes(SITE_TAG)) headers.set('Cache-Tag', [...tags, SITE_TAG].join(','));
  return headers;
}

export function siteWide(inner: CacheProvider): CacheProvider {
  return {
    ...inner,
    setHeaders: (options, request) =>
      withSiteTag(inner.setHeaders?.(options, request) ?? new Headers()),
    // Paths and tags alike: purging SITE_TAG covers them all.
    invalidate: (_options) => inner.invalidate({ tags: [SITE_TAG] }),
  };
}

const factory: CacheProviderFactory = (config) => siteWide(cloudflare(config));
export default factory;
