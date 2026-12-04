// Pure helpers for `himlio-site import` (cli/import.mjs), separate so tests can use them.

const key = () => Math.random().toString(36).slice(2, 10);

/** Width and height from the file's header (PNG, JPEG, GIF, WebP), or {} if unknown. */
export function imageSize(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47)
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  if (buf.length > 10 && buf.toString('ascii', 0, 3) === 'GIF')
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  if (
    buf.length > 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X')
      return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8 ')
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return {};
      const marker = buf[i + 1];
      const length = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      i += 2 + length;
    }
  }
  return {};
}

// ---- Rich text: a string of paragraphs → Portable Text ---------------------------------------

/**
 * Plain text to Portable Text: paragraphs split by blank lines, "## " and "### " headings,
 * "- " bullet and "1. " numbered lists, **bold**, *italic* and [links](url).
 */
export function richText(text) {
  const blocks = [];
  for (const chunk of text.replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    const lines = chunk.split('\n').filter((l) => l.trim());
    if (lines.length === 0) continue;
    const heading = /^(#{2,4}) (.*)$/.exec(lines[0]);
    if (heading && lines.length === 1) {
      blocks.push(span(heading[2], `h${heading[1].length}`));
      continue;
    }
    if (lines.every((l) => /^[-*] /.test(l))) {
      for (const l of lines) blocks.push({ ...span(l.slice(2)), listItem: 'bullet', level: 1 });
      continue;
    }
    if (lines.every((l) => /^\d+[.)] /.test(l))) {
      for (const l of lines)
        blocks.push({ ...span(l.replace(/^\d+[.)] /, '')), listItem: 'number', level: 1 });
      continue;
    }
    blocks.push(span(lines.join('\n')));
  }
  return blocks;
}

function span(text, style = 'normal') {
  const children = [];
  const markDefs = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  const push = (t, marks = []) =>
    t && children.push({ _type: 'span', _key: key(), text: t, marks });
  for (let m; (m = re.exec(text));) {
    push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      const k = key();
      markDefs.push({ _type: 'link', _key: k, href: m[2] });
      push(m[1], [k]);
    } else if (m[3] !== undefined) push(m[3], ['strong']);
    else push(m[4], ['em']);
    last = re.lastIndex;
  }
  push(text.slice(last));
  if (children.length === 0) push('');
  return { _type: 'block', _key: key(), style, markDefs, children };
}
