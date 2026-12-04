// A screen recording of the local site, for showing a design to someone who can't open it
// (a prospect, before the site exists anywhere but here). Part of @himlio/site.
//
//   himlio-site video [--out dir] [--url http://localhost:4644] [/path ...]
//
// Records desktop (1280×800) and mobile (390×844), light mode: each page is opened, scrolled
// slowly to the bottom, and held a moment. Without paths: the home page and the pages its
// header links to (at most 6). Writes <out>/desktop.webm and <out>/mobile.webm (default
// out: video/). WebM plays in browsers and most players; convert to MP4 for email if needed.
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { readHimlio } from '../dist/config.js';
import { localBase } from './local-site.mjs';

const args = process.argv.slice(3);
const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const base = localBase(args, readHimlio(process.cwd()));
const out = value('--out') ?? 'video';
const flagValues = new Set([value('--url'), value('--out')]);
const given = args.filter((a) => a.startsWith('/') && !flagValues.has(a));

const VARIANTS = [
  { name: 'desktop', viewport: { width: 1280, height: 800 } },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

/** The home page and the site's own pages its header links to. */
async function defaultPages(page) {
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const links = await page.$$eval('header a[href^="/"]', (as) =>
    as.map((a) => new URL(a.href).pathname)
  );
  return ['/', ...new Set(links.filter((p) => p !== '/' && !p.startsWith('/_')))].slice(0, 7);
}

/** Scrolls to the bottom at a reading pace (about 600 px per second), then holds. */
async function tour(page) {
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const end = () => document.documentElement.scrollHeight - window.innerHeight;
    while (window.scrollY < end() - 1) {
      window.scrollBy(0, 10);
      await pause(16);
    }
  });
  await page.waitForTimeout(1500);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const scratch = join(out, '.recording');
  for (const { name, ...options } of VARIANTS) {
    rmSync(scratch, { recursive: true, force: true });
    const probe = await browser.newPage();
    const pages = given.length ? given : await defaultPages(probe);
    await probe.close();
    const context = await browser.newContext({
      ...options,
      colorScheme: 'light',
      deviceScaleFactor: 1,
      recordVideo: { dir: scratch, size: options.viewport },
    });
    const page = await context.newPage();
    for (const path of pages) {
      const res = await page.goto(base + path, { waitUntil: 'networkidle' });
      if (!res?.ok()) console.warn(`${res?.status() ?? '?'} ${path}`);
      await tour(page);
    }
    const video = page.video();
    await context.close(); // the video is written when its context closes
    const file = join(out, `${name}.webm`);
    renameSync(await video.path(), file);
    console.log(`video: ${pages.join(', ')} -> ${file}`);
  }
  rmSync(scratch, { recursive: true, force: true });
} finally {
  await browser.close();
}
