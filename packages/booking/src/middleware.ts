// Booking's middleware (HimlioExtension.middleware), after the platform's: answers /_booking,
// the page behind the confirm and cancel links in booking emails (./link-page.ts).
import { defineMiddleware } from 'astro:middleware';
import { himlio } from '@himlio/site/runtime';
import { bookingPage, isBookingPage } from './link-page.js';

export const onRequest = defineMiddleware((context, next) => {
  if (!isBookingPage(context.url)) return next();
  const runtime = (context.locals as { emdash?: Parameters<typeof bookingPage>[1] }).emdash;
  return bookingPage(context.request, runtime, himlio.name, himlio.locale);
});
