import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { APP_PATHS, appFiles, manifest, readAppOptions } from '../dist/app.js';
import { appHead } from '../dist/site/app-head.js';

const root = mkdtempSync(join(tmpdir(), 'himlio-app-'));
const square = (size) =>
  sharp({ create: { width: size, height: size, channels: 4, background: '#c21f8f80' } })
    .png()
    .toBuffer();
writeFileSync(join(root, 'icon.png'), await square(600));
writeFileSync(join(root, 'small.png'), await square(256));
writeFileSync(
  join(root, 'icon.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#1d4ed8"/></svg>'
);
writeFileSync(
  join(root, 'wide.png'),
  await sharp({ create: { width: 800, height: 600, channels: 3, background: '#000' } })
    .png()
    .toBuffer()
);

test('the app option is checked: an icon that exists, colours like #1b0533', () => {
  assert.equal(readAppOptions(root, undefined), undefined);
  assert.deepEqual(readAppOptions(root, { icon: 'icon.png', themeColor: '#1b0533' }), {
    icon: 'icon.png',
    themeColor: '#1b0533',
    backgroundColor: '#ffffff',
  });
  assert.throws(
    () => readAppOptions(root, { icon: 'missing.png', themeColor: '#000' }),
    /not found/
  );
  assert.throws(() => readAppOptions(root, { icon: 'icon.gif', themeColor: '#000' }), /PNG/);
  assert.throws(() => readAppOptions(root, { icon: 'icon.png', themeColor: 'purple' }), /colour/);
});

test('the manifest and icons: right sizes, opaque where iOS and Android need it', async () => {
  const app = readAppOptions(root, { icon: 'icon.png', themeColor: '#1b0533' });
  const files = await appFiles(root, app, 'Peter Rylander', 'sv');
  assert.deepEqual(
    files.map((f) => f.path),
    [...APP_PATHS]
  );
  const m = JSON.parse(files[0].body);
  assert.equal(m.name, 'Peter Rylander');
  assert.equal(m.lang, 'sv');
  assert.equal(m.theme_color, '#1b0533');
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  const size = async (path) => {
    const meta = await sharp(files.find((f) => f.path === path).body).metadata();
    return [meta.width, meta.height, meta.hasAlpha];
  };
  assert.deepEqual((await size('/icon-512.png')).slice(0, 2), [512, 512]);
  assert.deepEqual((await size('/icon-192.png')).slice(0, 2), [192, 192]);
  assert.deepEqual(await size('/apple-touch-icon.png'), [180, 180, false]);
  assert.deepEqual(await size('/icon-maskable-512.png'), [512, 512, false]);
  assert.equal(manifest(app, 'Peter Rylander', 'sv'), files[0].body);
});

test('an SVG icon works at any size; a small or wide bitmap is refused', async () => {
  const svg = readAppOptions(root, { icon: 'icon.svg', themeColor: '#000' });
  assert.equal((await appFiles(root, svg, 'X', 'en')).length, APP_PATHS.length);
  const small = readAppOptions(root, { icon: 'small.png', themeColor: '#000' });
  await assert.rejects(appFiles(root, small, 'X', 'en'), /at least 512/);
  const wide = readAppOptions(root, { icon: 'wide.png', themeColor: '#000' });
  await assert.rejects(appFiles(root, wide, 'X', 'en'), /square/);
});

test('the head tags link the manifest and touch icon and set the theme colour', () => {
  const head = appHead('#1b0533');
  assert.match(head, /<link rel="manifest" href="\/manifest.webmanifest">/);
  assert.match(head, /<link rel="apple-touch-icon" href="\/apple-touch-icon.png">/);
  assert.match(head, /<meta name="theme-color" content="#1b0533">/);
});
