import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { imageSize, richText } from '../cli/content.mjs';

const strip = (blocks) =>
  blocks.map(({ _key, children, markDefs, ...b }) => ({
    ...b,
    text: children.map((c) => c.text).join(''),
    marks: children.flatMap((c) => c.marks),
    links: markDefs.map((m) => m.href),
  }));

test('rich text: paragraphs, headings and lists', () => {
  const out = strip(
    richText('Första stycket.\n\n## Rubrik\n\n- Ett\n- Två\n\n1. A\n2. B\n\nRad ett\nrad två')
  );
  assert.deepEqual(
    out.map((b) => [b.style, b.listItem ?? null, b.text]),
    [
      ['normal', null, 'Första stycket.'],
      ['h2', null, 'Rubrik'],
      ['normal', 'bullet', 'Ett'],
      ['normal', 'bullet', 'Två'],
      ['normal', 'number', 'A'],
      ['normal', 'number', 'B'],
      ['normal', null, 'Rad ett\nrad två'],
    ]
  );
});

test('rich text: bold, italic and links', () => {
  const [b] = richText('Läs **mer** på [vår sida](/om-oss), *tack*.');
  assert.equal(b.children.map((c) => c.text).join(''), 'Läs mer på vår sida, tack.');
  assert.deepEqual(b.children.find((c) => c.text === 'mer').marks, ['strong']);
  assert.deepEqual(b.children.find((c) => c.text === 'tack').marks, ['em']);
  const link = b.children.find((c) => c.text === 'vår sida');
  assert.equal(b.markDefs.find((m) => m._key === link.marks[0]).href, '/om-oss');
  // Every key is unique (Portable Text needs them).
  const keys = b.children.map((c) => c._key);
  assert.equal(new Set(keys).size, keys.length);
});

test('image size from PNG, GIF and JPEG headers', () => {
  const png = Buffer.alloc(33);
  png.writeUInt32BE(0x89504e47, 0);
  png.writeUInt32BE(640, 16);
  png.writeUInt32BE(480, 20);
  assert.deepEqual(imageSize(png), { width: 640, height: 480 });
  const gif = Buffer.from('GIF89a\x20\x03\x58\x02\x00\x00\x00\x00', 'latin1');
  assert.deepEqual(imageSize(gif), { width: 800, height: 600 });
  // A JPEG: SOI, an APP0 segment, then SOF0 with height 300 and width 400.
  const jpeg = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x2c, 0x01,
    0x90, 0x03, 0x00, 0x00, 0x00, 0x00,
  ]);
  assert.deepEqual(imageSize(jpeg), { width: 400, height: 300 });
  assert.deepEqual(imageSize(Buffer.from('not an image')), {});
});

test('the content file doc and the import know the same top-level keys', () => {
  const doc = readFileSync(new URL('../docs/content-file.md', import.meta.url), 'utf8');
  const cli = readFileSync(new URL('../cli/import.mjs', import.meta.url), 'utf8');
  const known = /const KNOWN = new Set\(\[([^\]]*)\]\)/
    .exec(cli)[1]
    .match(/'([^']+)'/g)
    .map((k) => k.slice(1, -1));
  for (const k of known.filter((k) => k !== '$schema')) assert.ok(doc.includes(`| \`${k}\``), k);
});
