import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HSTS, withHsts } from '../dist/runtime/hsts.js';

const hsts = (url, init) =>
  withHsts(new Request(url), new Response('x', init)).headers.get('Strict-Transport-Security');

test('HTTPS responses get HSTS for the hostname only, never local or plain HTTP', () => {
  assert.equal(hsts('https://walterco.se/'), HSTS);
  assert.doesNotMatch(HSTS, /includeSubDomains|preload/);
  assert.equal(hsts('http://walterco.se/'), null);
  assert.equal(hsts('https://localhost/'), null);
  assert.equal(
    hsts('https://x.se/', { headers: { 'Strict-Transport-Security': 'max-age=1' } }),
    'max-age=1'
  );
});

test('the response keeps its status, headers and body', async () => {
  const res = withHsts(
    new Request('https://x.se/'),
    new Response('hello', { status: 404, headers: { 'Cache-Tag': 'pages' } })
  );
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('Cache-Tag'), 'pages');
  assert.equal(await res.text(), 'hello');
});
