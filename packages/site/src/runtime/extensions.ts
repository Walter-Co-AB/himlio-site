// Extensions' work on the platform's minute cron (HimlioExtension in ../config.ts), against the
// EmDash runtime, outside any request: keep each extension plugin's MCP tools turned on for
// connectors, then run each extension's `everyMinute` task. One failing task doesn't stop the
// others.
import { extensionMinute, extensionPluginIds } from 'virtual:himlio/config';
import { enablePluginTools, type FormToolsRuntime } from './form-tools.js';

export async function extensionsCronPass(): Promise<void> {
  if (extensionMinute.length === 0 && extensionPluginIds.length === 0) return;
  const { withEmDashRuntime } = await import('emdash/middleware');
  await withEmDashRuntime(async (runtime) => {
    for (const id of extensionPluginIds)
      if (await enablePluginTools(runtime as unknown as FormToolsRuntime, id))
        console.log(`[himlio] ${id}: MCP tools turned on for connectors`);
    for (const { name, run } of extensionMinute)
      await Promise.resolve()
        .then(() => run(runtime as never))
        .catch((error: unknown) => console.error(`[scheduled] ${name} failed:`, error));
  });
}
