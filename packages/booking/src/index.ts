// @himlio/booking: booking for a Himlio site, as a platform extension. In astro.config.mjs:
//
//   import { defineHimlioConfig } from '@himlio/site';
//   import booking from '@himlio/booking';
//   export default defineHimlioConfig({ himlio: { extensions: [booking()] } });
//
// It adds the booking plugin (Booking in the admin, the Booking block, its routes and MCP
// tools), the /_booking page behind the links in its emails, and its maintenance on the
// platform's minute. Node-safe: the config is loaded in plain Node.
import type { HimlioExtension } from '@himlio/site';
import { bookingPlugin } from './descriptor.js';
import { BOOKING_INSTRUCTIONS } from './instructions.js';

export { bookingPlugin };

export default function booking(): HimlioExtension {
  return {
    name: '@himlio/booking',
    plugins: [bookingPlugin()],
    middleware: '@himlio/booking/middleware',
    everyMinute: '@himlio/booking/minute',
    instructions: BOOKING_INSTRUCTIONS,
  };
}
