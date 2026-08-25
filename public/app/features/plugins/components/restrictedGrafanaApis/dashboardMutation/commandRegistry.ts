/**
 * Every Mutation API command, across every document type: `getPayloadSchema` answers for commands that
 * are not currently mounted, so it needs the union of the per-resource lists. Composed here, the
 * app-level wiring for this API, because this is the one module that already sees both features, and
 * kept out of `dashboardMutationApi.ts` so importing the list does not run its factory registration.
 *
 * The command modules are imported lazily: they reach deep into the dashboard-scene and notebook
 * graphs, and this module is evaluated at boot. The import is triggered on first use (a plugin
 * asking for a schema, or a document mounting a client) rather than at boot, so the large command
 * chunk never competes with first paint; until it resolves the list reads as empty, which callers
 * already handle (`getPayloadSchema` is nullable by contract).
 */

import { FlagKeys, getFeatureFlagClient } from '@grafana/runtime/internal';
import type { MutationCommand } from 'app/features/dashboard-scene/mutation-api/commands/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous by construction: commands from every resource, each typed on its own scene
let dashboardCommands: Array<MutationCommand<any, any>> = [];
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous by construction: commands from every resource, each typed on its own scene
let notebookCommands: Array<MutationCommand<any, any>> = [];

let commandsReady: Promise<unknown> | null = null;

/** Starts loading the command lists if needed; resolves once they are available. */
export function whenMutationCommandsReady(): Promise<unknown> {
  commandsReady ??= Promise.all([
    import('app/features/dashboard-scene/mutation-api').then((m) => {
      dashboardCommands = m.DASHBOARD_COMMANDS;
    }),
    import('app/features/notebook/mutation-api/registry').then((m) => {
      notebookCommands = m.NOTEBOOK_COMMANDS;
    }),
  ]).catch((error) => {
    console.error('Failed to load mutation API commands', error);
  });
  return commandsReady;
}

/**
 * A function, not a module-level array: the command lists arrive asynchronously (see above), and
 * deferring the read to call time also steps over the import cycle between the commands and the
 * plugin extensions registry.
 *
 * Notebook commands are flag-gated for the same reason `DashboardMutationClient` gates them.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous by construction: commands from every resource, each typed on its own scene
export function allMutationCommands(): Array<MutationCommand<any, any>> {
  // Kick off (or continue) loading so a caller that got an empty answer gets
  // the real one on a later call.
  void whenMutationCommandsReady();

  const gatedNotebookCommands = getFeatureFlagClient().getBooleanValue(FlagKeys.DashboardNotebooks, false)
    ? notebookCommands
    : [];

  return [...dashboardCommands, ...gatedNotebookCommands];
}
