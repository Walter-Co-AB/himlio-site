declare module 'virtual:himlio/config' {
  import type { ExtensionRuntime, HimlioFacts } from './config.js';
  export const facts: HimlioFacts;
  export const modelMigrations: { name: string; seed: unknown }[];
  export const siteCrons: Record<
    string,
    (controller: ScheduledController, env: unknown, ctx: ExecutionContext) => void | Promise<void>
  >;
  /** Each extension's `everyMinute` task (HimlioExtension). */
  export const extensionMinute: {
    name: string;
    run: (runtime: ExtensionRuntime) => void | Promise<void>;
  }[];
  /** The ids of the extensions' EmDash plugins. */
  export const extensionPluginIds: string[];
  /** The web app manifest's theme colour, when the site has the app option. */
  export const app: { themeColor: string } | null;
  /** The extensions' guidance for AI connectors. */
  export const extensionInstructions: string[];
}
