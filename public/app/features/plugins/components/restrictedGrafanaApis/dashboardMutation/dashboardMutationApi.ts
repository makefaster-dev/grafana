/**
 * Dashboard Mutation API -- Restricted API wrapper with built-in store.
 *
 * This module manages the single active MutationClient instance and provides
 * the API object that is exposed to plugins via RestrictedGrafanaApis.
 *
 * The mutation client is created/destroyed automatically when a document's scene
 * activates/deactivates, via the clientBridge. Only one document is ever mounted at
 * a time, so there is one slot.
 * Plugins access it through RestrictedGrafanaApis context -- they cannot
 * import this module directly because it lives inside the core bundle.
 */

import type { DashboardMutationAPI } from '@grafana/data';
import { provideMutationClientFactory } from 'app/features/dashboard-scene/mutation-api/clientBridge';
import type { MutationClient, MutationRequest } from 'app/features/dashboard-scene/mutation-api/types';
import type { DashboardScene } from 'app/features/dashboard-scene/scene/DashboardScene';
import type { NotebookScene } from 'app/features/notebook/scene/NotebookScene';

import { allMutationCommands } from './commandRegistry';

let _client: MutationClient | null = null;
// Tracks the in-flight client creation, so `execute` calls that race the
// lazily imported client implementation wait for it instead of failing.
let _clientPromise: Promise<MutationClient | null> | null = null;

// The client classes are imported on demand: they reach deep into the
// dashboard-scene and notebook graphs, and this module is evaluated at boot.
// The factory has to return the teardown synchronously, so the creation is
// tracked with a promise the API methods await.
provideMutationClientFactory((sceneObject, resource) => {
  const clientPromise = (async () => {
    try {
      if (resource === 'notebook') {
        const { NotebookMutationClient } = await import('app/features/notebook/mutation-api/NotebookMutationClient');
        // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the bridge erases the scene type; `resource` is what says which it is
        return new NotebookMutationClient(sceneObject as NotebookScene);
      }
      const { DashboardMutationClient } = await import(
        'app/features/dashboard-scene/mutation-api/DashboardMutationClient'
      );
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the bridge erases the scene type; `resource` is what says which it is
      return new DashboardMutationClient(sceneObject as DashboardScene);
    } catch (error) {
      console.error('Failed to register Dashboard Mutation API:', error);
      return null;
    }
  })();

  _clientPromise = clientPromise;
  clientPromise.then((client) => {
    // Only publish the client if this document is still the mounted one.
    if (_clientPromise === clientPromise) {
      _client = client;
    }
  });

  return () => {
    if (_clientPromise === clientPromise) {
      _clientPromise = null;
      _client = null;
    }
  };
});

/** @internal — exposed only for unit tests that need to inject a mock client. */
export function setDashboardMutationClientForTests(client: MutationClient | null): void {
  _client = client;
  _clientPromise = client ? Promise.resolve(client) : null;
}

export const dashboardMutationApi: DashboardMutationAPI = {
  execute: async (mutation: MutationRequest) => {
    const client = _client ?? (_clientPromise ? await _clientPromise : null);
    if (!client) {
      throw new Error('Dashboard Mutation API is not available. No dashboard is currently loaded.');
    }
    return client.execute(mutation);
  },
  getPayloadSchema: (commandId: string) => {
    const normalized = commandId.toUpperCase();
    // Every command, not just the ones the mounted document exposes: `execute` is what enforces where a
    // command can run.
    const cmd = allMutationCommands().find((c) => c.name === normalized);
    return cmd?.payloadSchema ?? null;
  },
  getAvailableCommands: () => {
    return _client?.getAvailableCommands() ?? [];
  },
};
