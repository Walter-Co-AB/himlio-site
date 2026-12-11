// Serves /llms.txt from the platform middleware (../site/llms.ts): the site title and tagline,
// Company details, the published pages and the latest news. Cached for an hour.
import { getEmDashCollection, getSiteSettings } from 'emdash';
import { facts } from 'virtual:himlio/config';
import { language } from '../site/language.js';
import { llmsTxt } from '../site/llms.js';
import { contactDetails } from './contact.js';
import { feedPath, postPath } from './news.js';

export const isLlmsTxt = (url: URL) => url.pathname === '/llms.txt';

const HOME = new Set(['home', 'start']);

export async function llmsResponse(url: URL): Promise<Response> {
  const [settings, contact, pages, posts] = await Promise.all([
    getSiteSettings(),
    contactDetails(),
    getEmDashCollection('pages', { limit: 100, orderBy: { title: 'asc' } }),
    getEmDashCollection('posts', { limit: 10, orderBy: { published_at: 'desc' } }),
  ]);
  const origin = (facts.url ?? settings.url ?? url.origin).replace(/\/$/, '');
  const title = (e: { data: unknown }) => String((e.data as { title?: unknown }).title ?? '');
  const body = llmsTxt({
    name: settings.title?.trim() || facts.name,
    description: settings.tagline?.trim() || undefined,
    origin,
    lang: language(facts.locale),
    contact,
    pages: (pages.entries ?? [])
      .filter((p) => title(p))
      .map((p) => ({ title: title(p), path: HOME.has(p.id) ? '/' : `/${p.id}` }))
      .sort((a, b) => (a.path === '/' ? -1 : b.path === '/' ? 1 : 0)),
    posts: (posts.entries ?? [])
      .filter((p) => title(p))
      .map((p) => ({
        title: title(p),
        path: postPath(p.id),
        excerpt: ((p.data as { excerpt?: string | null }).excerpt ?? undefined) || undefined,
      })),
    feedPath: feedPath(),
  });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
