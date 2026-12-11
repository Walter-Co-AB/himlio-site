// The web app manifest and home-screen icons (HimlioOptions.app): when a visitor adds the site to
// their phone's home screen, it gets the site's icon and name instead of a page screenshot, and
// the browser takes the brand colour. Generated from one square image in the site's repo, at
// build time into the client output (served as static files) and on request in `astro dev`.
// No service worker: nothing is cached, so visitors never see stale pages. Node only (sharp).
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import sharp from 'sharp';

export interface AppOptions {
  /**
   * A square image in the site's repo, at least 512×512 (PNG, JPEG or WebP) or an SVG, relative
   * to the project root, e.g. "src/assets/app-icon.png". Keep the motif clear of the edges.
   */
  icon: string;
  /** The brand colour for the browser's toolbar and the manifest, e.g. "#1b0533". */
  themeColor: string;
  /** Behind the icon where it is transparent (iOS) and on the launch screen. Default white. */
  backgroundColor?: string;
}

export interface AppFile {
  path: string;
  type: string;
  body: Buffer | string;
}

/** The files the app option writes, at the site root. */
export const APP_PATHS = [
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
] as const;

const COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const FORMATS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);

const fail = (message: string): never => {
  throw new Error(`[himlio] app: ${message}`);
};

/** Checks the option (without reading the image) and returns it with its defaults. */
export function readAppOptions(root: string, app: unknown): Required<AppOptions> | undefined {
  if (app === undefined) return undefined;
  if (!app || typeof app !== 'object') fail('must be { icon, themeColor }');
  const { icon, themeColor, backgroundColor = '#ffffff' } = app as AppOptions;
  if (typeof icon !== 'string' || !icon)
    fail('icon is the path of a square image, e.g. src/assets/app-icon.png');
  if (!FORMATS.has(extname(icon).toLowerCase()))
    fail(`icon must be PNG, JPEG, WebP or SVG (${icon})`);
  if (!existsSync(resolve(root, icon))) fail(`icon not found: ${icon}`);
  for (const [key, value] of Object.entries({ themeColor, backgroundColor }))
    if (typeof value !== 'string' || !COLOR.test(value))
      fail(`${key} must be a colour like "#1b0533"`);
  return { icon, themeColor, backgroundColor };
}

/** The manifest, in the site's name and language. */
export function manifest(app: Required<AppOptions>, name: string, locale: string): string {
  return JSON.stringify(
    {
      name,
      short_name: name,
      lang: locale,
      start_url: '/',
      scope: '/',
      // Opens like a browser tab with minimal controls (a back button), where supported.
      display: 'minimal-ui',
      theme_color: app.themeColor,
      background_color: app.backgroundColor,
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2
  );
}

/** Every file, from the icon. Fails on an image that isn't square or is too small. */
export async function appFiles(
  root: string,
  app: Required<AppOptions>,
  name: string,
  locale: string
): Promise<AppFile[]> {
  const source = readFileSync(resolve(root, app.icon));
  const svg = extname(app.icon).toLowerCase() === '.svg';
  // An SVG is drawn large enough for every size; a bitmap must be big enough already.
  const input = () => sharp(source, svg ? { density: 512 } : {});
  const { width = 0, height = 0 } = await input().metadata();
  if (!svg && (width < 512 || height < 512))
    fail(`${app.icon} is ${width}×${height}; it must be at least 512×512`);
  if (Math.abs(width - height) > Math.max(width, height) * 0.02)
    fail(`${app.icon} is ${width}×${height}; it must be square`);

  const png = (size: number) => input().resize(size, size, { fit: 'cover' }).png().toBuffer();
  // iOS shows transparency as black, and Android's maskable icons are cut to a circle or
  // squircle: both get the background colour behind, the maskable one with a safe margin.
  const flat = async (size: number, inner = size) => {
    const icon = await input()
      .resize(inner, inner, { fit: 'contain', background: '#0000' })
      .png()
      .toBuffer();
    // sharp composites last in its pipeline, so flatten in a second pass.
    const layered = await sharp({
      create: { width: size, height: size, channels: 4, background: app.backgroundColor },
    })
      .composite([{ input: icon, gravity: 'centre' }])
      .png()
      .toBuffer();
    return sharp(layered).flatten({ background: app.backgroundColor }).png().toBuffer();
  };

  return [
    {
      path: '/manifest.webmanifest',
      type: 'application/manifest+json',
      body: manifest(app, name, locale),
    },
    { path: '/icon-192.png', type: 'image/png', body: await png(192) },
    { path: '/icon-512.png', type: 'image/png', body: await png(512) },
    { path: '/icon-maskable-512.png', type: 'image/png', body: await flat(512, 410) },
    { path: '/apple-touch-icon.png', type: 'image/png', body: await flat(180) },
  ];
}
