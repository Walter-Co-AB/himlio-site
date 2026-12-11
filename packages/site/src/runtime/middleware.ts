// The platform's middleware, registered by himlio() after EmDash's own. A site's own
// src/middleware.ts runs after it; nothing to wire up. It also answers the News feed (news.ts)
// and /llms.txt (llms.ts).
// Extensions' middleware (HimlioExtension.middleware) runs after it, before the site's.
import { defineMiddleware } from 'astro:middleware';
import { startModelMigrations } from './model-migrations.js';
import { isLlmsTxt, llmsResponse } from './llms.js';
import { isNewsFeed, newsFeed } from './news.js';

/**
 * Starts pending content-model migrations after the response, without delaying it. Only when a
 * Cloudflare request context is available (Workers and `astro dev`), not during the build.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  if (isNewsFeed(context.url) && context.request.method === 'GET') return newsFeed(context.url);
  if (isLlmsTxt(context.url) && context.request.method === 'GET') return llmsResponse(context.url);
  const response = await next();
  const cf = (context.locals as { cfContext?: { waitUntil(p: Promise<unknown>): void } }).cfContext;
  if (cf) startModelMigrations((promise) => cf.waitUntil(promise));
  return response;
});
