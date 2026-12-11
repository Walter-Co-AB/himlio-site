// `himlio-site old-urls <old site URL | sitemap URL | file>`: which of the old website's URLs
// still work on the new site, before it goes live. Part of @himlio/site.
//
// Reads every page of the old site from its sitemap (sitemap indexes followed; Wix, WordPress
// and Squarespace publish one at /sitemap.xml), or from a file with one URL or path per line.
// Requests each path on this repo's local dev server (or --url) and reports what happens. For
// the paths that would be 404, it prints a `redirects` block for astro.config.mjs with a guess
// at the new page (the page whose URL shares the most words), to check by hand: Google and
// visitors' bookmarks keep using the old URLs, and a 301 keeps them working.
import { existsSync, readFileSync } from 'node:fs';
import { readHimlio } from '../dist/config.js';
import { localBase } from './local-site.mjs';

const args = process.argv.slice(3);
const urlFlag = args.indexOf('--url');
const source = args.find((a, i) => !a.startsWith('--') && (urlFlag < 0 || i !== urlFlag + 1));
if (!source) {
  console.error('usage: himlio-site old-urls <old site URL | sitemap URL | file> [--url local]');
  process.exit(1);
}
const base = localBase(args, readHimlio(process.cwd()));

const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');

/** Every page URL in a sitemap, following sitemap indexes (at most 50 sitemaps). */
async function sitemapUrls(url, seen = new Set()) {
  if (seen.has(url) || seen.size >= 50) return [];
  seen.add(url);
  const res = await fetch(url, { headers: { 'User-Agent': 'himlio-site old-urls' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const xml = await res.text();
  const found = locs(xml).map(decode);
  if (/<sitemapindex/i.test(xml))
    return (await Promise.all(found.map((u) => sitemapUrls(u, seen)))).flat();
  return found;
}

async function oldPaths() {
  if (existsSync(source))
    return readFileSync(source, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
  const url = new URL(source.includes('://') ? source : `https://${source}`);
  return sitemapUrls(url.pathname.endsWith('.xml') ? url.href : `${url.origin}/sitemap.xml`);
}

const pathOf = (u) => {
  try {
    const { pathname } = new URL(u, 'https://x');
    return decodeURI(pathname).replace(/(.)\/$/, '$1');
  } catch {
    return u;
  }
};

const words = (path) =>
  new Set(
    path
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 1)
  );

/** The new site's own pages, from its sitemap, for guessing targets. */
async function newPaths() {
  try {
    // The home page's own slug (/home) redirects to /.
    const paths = (await sitemapUrls(`${base}/sitemap.xml`)).map(pathOf);
    return [...new Set(paths.filter((p) => p !== '/home' && p !== '/start'))];
  } catch {
    return ['/'];
  }
}

function guess(path, candidates) {
  const mine = words(path);
  let best = '/';
  let score = 0;
  for (const c of candidates) {
    const theirs = words(c);
    const shared = [...mine].filter(
      (w) => theirs.has(w) || [...theirs].some((t) => t.startsWith(w) || w.startsWith(t))
    ).length;
    if (shared > score) [best, score] = [c, shared];
  }
  return best;
}

const paths = [...new Set((await oldPaths()).map(pathOf))].sort();
const candidates = await newPaths();
const missing = [];
for (const path of paths) {
  const res = await fetch(base + encodeURI(path), { redirect: 'manual' });
  const where = res.headers.get('location');
  const status = res.status;
  if (status === 404) missing.push(path);
  console.log(`${status} ${path}${where ? ` -> ${pathOf(where)}` : ''}`);
}
console.log(`\n${paths.length} old URLs, ${missing.length} would be 404 on the new site.`);
if (missing.length) {
  console.log('\nA start for astro.config.mjs (check every target):\n\n  redirects: {');
  for (const path of missing)
    console.log(`    ${JSON.stringify(path)}: ${JSON.stringify(guess(path, candidates))},`);
  console.log('  },');
}
