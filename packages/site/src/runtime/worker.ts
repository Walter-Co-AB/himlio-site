import handler, {
  createScheduledHandler,
  EmDashRoom,
  EmDashRoomSite,
  PluginBridge,
} from '@emdash-cms/cloudflare/worker';
import { extensionInstructions, facts, siteCrons } from 'virtual:himlio/config';
import { extensionsCronPass } from './extensions.js';
import { formsCronPass } from './form-recipients.js';
import { guardFormsRequest, isFormsWritePath } from './forms-guard.js';
import { addMcpInstructions, initializeIds, isMcpPath } from './mcp-instructions.js';
import {
  isOAuthScopePath,
  limitOAuthScopes,
  refusesOAuthToken,
  refusesSiteUrlChange,
} from './oauth-scopes.js';
import { withHsts } from './hsts.js';
import { deleteExpiredSessions } from './session-d1.js';

export { EmDashRoom, EmDashRoomSite, PluginBridge };

const emdashScheduled = createScheduledHandler();

const PLATFORM_CRON = '* * * * *';

// The platform's minute: scheduled publishing and maintenance (EmDash), session cleanup,
// notification recipients on forms that have none, and the extensions' work (extensions.ts).
// Any other expression is the site's own (himlio({ crons })).
const scheduled: ExportedHandlerScheduledHandler<Env> = (controller, env, ctx) => {
  if (controller.cron === PLATFORM_CRON) {
    emdashScheduled(controller, env, ctx);
    ctx.waitUntil(
      deleteExpiredSessions(env.DB).catch((error: unknown) => {
        console.error('[scheduled] deleting expired sessions failed:', error);
      })
    );
    ctx.waitUntil(
      formsCronPass(facts.forms.notify).catch((error: unknown) => {
        console.error('[scheduled] forms pass failed:', error);
      })
    );
    ctx.waitUntil(
      extensionsCronPass().catch((error: unknown) => {
        console.error('[scheduled] extensions pass failed:', error);
      })
    );
    return;
  }
  const handler = siteCrons[controller.cron];
  if (!handler) {
    console.warn(`[scheduled] no handler for cron "${controller.cron}"`);
    return;
  }
  ctx.waitUntil(
    Promise.resolve()
      .then(() => handler(controller, env, ctx))
      .catch((error: unknown) => console.error(`[scheduled] "${controller.cron}" failed:`, error))
  );
};

interface Env {
  DB: D1Database;
}

// Sites on Himlio can't have Cron Triggers. The platform calls POST /_himlio/cron instead,
// with the cron expression in X-Himlio-Cron. The router only lets the platform reach
// /_himlio/*; anything else under it answers 404 here too.
function himlio(request: Request, env: Env, ctx: ExecutionContext): Response {
  const { pathname } = new URL(request.url);
  if (pathname !== '/_himlio/cron') return new Response('Not found', { status: 404 });
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  }
  const cron = request.headers.get('X-Himlio-Cron')?.trim();
  if (!cron || cron.length > 100) return new Response('Bad request', { status: 400 });

  const controller: ScheduledController = {
    cron,
    scheduledTime: Date.now(),
    noRetry() {},
  };
  // The work runs in ctx.waitUntil, so the platform gets its answer straight away.
  scheduled(controller, env, ctx);
  return new Response(null, { status: 202 });
}

export default {
  ...handler,
  async fetch(request, env, ctx) {
    return withHsts(request, cacheImageVariants(request, await route(request, env, ctx)));
  },
  scheduled,
} satisfies ExportedHandler<Env>;

/**
 * Resized images (`/_image`, himlio({ images })) stay in the Workers Cache for a day. EmDash
 * 1.5 sends them with `max-age=0`, which would resize the photo again on every view; a new
 * upload has a new URL, so a day is safe. Browsers keep revalidating as EmDash asks.
 */
function cacheImageVariants(request: Request, response: Response): Response {
  if (new URL(request.url).pathname !== '/_image' || response.status !== 200) return response;
  if (!response.headers.get('Content-Type')?.startsWith('image/')) return response;
  if (response.headers.has('Cloudflare-CDN-Cache-Control')) return response;
  const headers = new Headers(response.headers);
  headers.set('Cloudflare-CDN-Cache-Control', 'public, max-age=86400');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** Platform rules in front of EmDash's handler. */
type IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

async function route(request: IncomingRequest, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/_himlio/')) return himlio(request, env, ctx);
  if (refusesOAuthToken(request)) return new Response('Forbidden', { status: 403 });
  const siteUrl = await refusesSiteUrlChange(request);
  if (siteUrl) return siteUrl;
  if (isFormsWritePath(url)) {
    // Platform rules for forms: no autoresponder, retention at most a year (forms-guard.ts).
    const guarded = await guardFormsRequest(request, facts.forms.notify);
    if (guarded instanceof Response) return guarded;
    return handler.fetch!(guarded as typeof request, env, ctx);
  }
  if (isMcpPath(url)) {
    const ids = await initializeIds(request);
    return addMcpInstructions(await handler.fetch!(request, env, ctx), ids, extensionInstructions);
  }
  if (isOAuthScopePath(url)) {
    const limited = await limitOAuthScopes(request);
    if (limited instanceof Response) return limited;
    // Same request with rewritten scopes; it keeps the original's cf properties.
    return handler.fetch!(limited as typeof request, env, ctx);
  }
  return handler.fetch!(request, env, ctx);
}
