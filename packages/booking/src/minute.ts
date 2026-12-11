// Booking's work on the platform's minute (HimlioExtension.everyMinute), with the EmDash runtime
// outside any request: the plugin's maintenance route (expire unconfirmed holds, reminders,
// retention, the customer's calendar), which itself runs at most every 5 minutes. The platform
// keeps the plugin's MCP tools turned on.
import type { ExtensionRuntime } from '@himlio/site';
import { BOOKING_PLUGIN_ID } from './store.js';

export default async function bookingMinute(runtime: ExtensionRuntime): Promise<void> {
  const result = (await runtime.handlePluginApiRoute(
    BOOKING_PLUGIN_ID,
    'POST',
    '/maintenance',
    new Request('https://internal/maintenance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
  )) as { success?: boolean };
  if (!result?.success)
    throw new Error(`booking maintenance failed: ${JSON.stringify(result).slice(0, 300)}`);
}
