import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SITE_TAG, siteWide } from '../dist/runtime/cache-provider.js';

const fake = () => {
  const purged = [];
  return {
    purged,
    provider: {
      name: 'fake',
      setHeaders: (options) => new Headers({ 'Cache-Tag': (options.tags ?? []).join(',') }),
      invalidate: async (options) => void purged.push(options),
    },
  };
};

test('every cached page carries the site tag, next to its own', () => {
  const { provider } = fake();
  const headers = siteWide(provider).setHeaders({ tags: ['pages'] }, new Request('https://x/'));
  assert.equal(headers.get('Cache-Tag'), `pages,${SITE_TAG}`);
  const bare = siteWide(provider).setHeaders({}, new Request('https://x/'));
  assert.equal(bare.get('Cache-Tag'), SITE_TAG);
});

test('any purge (settings, a menu, an entry, a path) purges the whole site', async () => {
  const { provider, purged } = fake();
  const site = siteWide(provider);
  await site.invalidate({ tags: ['emdash:settings'] });
  await site.invalidate({ path: '/kontakt' });
  assert.deepEqual(purged, [{ tags: [SITE_TAG] }, { tags: [SITE_TAG] }]);
});
