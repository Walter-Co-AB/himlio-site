// Talking to this repo's local dev server through EmDash's admin API, for `himlio-site
// fixtures` and `himlio-site import`. Uses EmDash's dev-only setup bypass, so it only works
// against `astro dev`, and refuses servers that aren't this checkout's (AGENTS.md, "Working
// alongside other agents").
import { execFileSync } from 'node:child_process';
import { devPort, readHimlio } from '../dist/config.js';

/** The local server from `--url <url>` in args, or this repo's dev port. */
export function localBase(args, himlio = readHimlio(process.cwd())) {
  const url = args.includes('--url') ? args[args.indexOf('--url') + 1] : undefined;
  return (url ?? `http://localhost:${devPort(himlio.slug)}`).replace(/\/$/, '');
}

export function localSite(base) {
  function assertOwnServer() {
    const { hostname, port } = new URL(base);
    if (!['localhost', '127.0.0.1'].includes(hostname))
      throw new Error(`not a local server: ${base}`);
    let cwd = '';
    try {
      const pid = execFileSync('lsof', ['-nP', '-t', `-iTCP:${port}`, '-sTCP:LISTEN'], {
        encoding: 'utf8',
      })
        .trim()
        .split('\n')[0];
      cwd = execFileSync('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn'], { encoding: 'utf8' })
        .split('\n')
        .find((l) => l.startsWith('n'))
        ?.slice(1);
    } catch {
      throw new Error(`no server listening on port ${port}; start it with npx himlio-site dev`);
    }
    if (cwd !== process.cwd()) throw new Error(`port ${port} belongs to ${cwd}, not this repo`);
  }

  const jar = new Map(); // cookie name -> value
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');

  async function api(method, path, body) {
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: base,
        'X-EmDash-Request': '1',
        ...(jar.size ? { Cookie: cookie() } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const header of res.headers.getSetCookie()) {
      const [pair] = header.split(';');
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      if (value && !/max-age=0|expires=thu, 01 jan 1970/i.test(header)) jar.set(name, value);
      else jar.delete(name);
    }
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json };
  }

  const ok = (r, what) => {
    if (r.status >= 400)
      throw new Error(`${what}: ${r.status} ${JSON.stringify(r.json).slice(0, 300)}`);
    return r.json;
  };

  /** Checks the server, applies content-model migrations (first request), signs in. */
  async function connect() {
    assertOwnServer();
    await fetch(base + '/');
    ok(await api('POST', '/_emdash/api/setup/dev-bypass'), 'dev bypass');
  }

  /** Uploads an image to the media library; returns the value an image field takes. */
  async function uploadImage({ data, filename, mimeType, width, height, alt = '' }) {
    const form = new FormData();
    form.append('file', new Blob([data], { type: mimeType }), filename);
    form.append('alt', alt);
    if (width) form.append('width', String(width));
    if (height) form.append('height', String(height));
    form.append('deduplicate', 'true');
    const res = await fetch(base + '/_emdash/api/media', {
      method: 'POST',
      headers: { Origin: base, 'X-EmDash-Request': '1', Cookie: cookie() },
      body: form,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok)
      throw new Error(`upload ${filename}: ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
    const item = json.data.item;
    return {
      provider: 'local',
      id: item.id,
      src: item.url,
      filename: item.filename,
      mimeType: item.mimeType,
      width: item.width ?? width,
      height: item.height ?? height,
      alt,
    };
  }

  /** Creates or updates an entry, then publishes it (unless `draft`). */
  async function upsertEntry(collection, slug, data, { draft = false } = {}) {
    const at = `/_emdash/api/content/${collection}`;
    const existing = await api('GET', `${at}/${slug}`);
    if (existing.status === 200) {
      const rev = existing.json.data._rev;
      ok(await api('PUT', `${at}/${slug}`, { _rev: rev, data }), `update ${collection}/${slug}`);
    } else {
      ok(await api('POST', at, { slug, data }), `create ${collection}/${slug}`);
    }
    if (draft) return;
    const after = ok(await api('GET', `${at}/${slug}`), `read ${slug}`).data.item;
    if (after.status !== 'published' || after.draftRevisionId)
      ok(await api('POST', `${at}/${slug}/publish`, {}), `publish ${collection}/${slug}`);
  }

  // Unpublish rather than delete: a trashed entry keeps its slug, so it couldn't be created
  // again.
  async function unpublishEntry(collection, slug) {
    const at = `/_emdash/api/content/${collection}`;
    const existing = await api('GET', `${at}/${slug}`);
    if (existing.status === 200 && existing.json.data.item.status === 'published')
      ok(await api('POST', `${at}/${slug}/unpublish`, {}), `unpublish ${slug}`);
    return existing.status === 200;
  }

  const COMPANY_ENTRY = 'company-details'; // renamed from foretagsuppgifter by 0003

  /** Updates the Company details entry (the platform's `company` collection). */
  async function setCompany(data) {
    const entry = await api('GET', `/_emdash/api/content/company/${COMPANY_ENTRY}`);
    if (entry.status !== 200) {
      console.warn('company entry not found (content-model migration not applied yet?); skipped');
      return;
    }
    ok(
      await api('PUT', `/_emdash/api/content/company/${COMPANY_ENTRY}`, {
        _rev: entry.json.data._rev,
        data,
      }),
      'update company'
    );
  }

  return { base, api, ok, connect, uploadImage, upsertEntry, unpublishEntry, setCompany };
}
