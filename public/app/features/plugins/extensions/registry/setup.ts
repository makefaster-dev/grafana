/* eslint-disable @grafana/i18n/no-untranslated-strings */
import { type ComponentType, createElement, lazy, Suspense } from 'react';

import { type AppPluginConfig, PluginExtensionExposedComponents } from '@grafana/data';
import { getAppPluginMetas, getCachedPromise } from '@grafana/runtime/internal';

import { getCoreExtensionConfigurations } from '../getCoreExtensionConfigurations';

import { AddedComponentsRegistry } from './AddedComponentsRegistry';
import { AddedFunctionsRegistry } from './AddedFunctionsRegistry';
import { AddedLinksRegistry } from './AddedLinksRegistry';
import { ExposedComponentsRegistry } from './ExposedComponentsRegistry';
import { type PluginExtensionRegistries } from './types';

// The core exposed components are only ever rendered on demand by plugins, so
// they are loaded lazily to keep their (often heavy) feature graphs off the
// eagerly loaded boot bundle.
function lazyExposedComponent<P extends {}>(loader: () => Promise<{ default: ComponentType<P> }>): ComponentType<P> {
  const Component = lazy(loader);
  return function LazyExposedComponent(props: P) {
    return createElement(Suspense, { fallback: null }, createElement(Component, props));
  };
}

const CentralAlertHistorySceneExposedComponent = lazyExposedComponent(
  () =>
    import(
      'app/features/alerting/unified/components/rules/central-state-history/CentralAlertHistorySceneExposedComponent'
    )
);

const CreateAlertFromPanelExposedComponent = lazyExposedComponent(async () => {
  const { CreateAlertFromPanelExposedComponent } = await import(
    'app/features/alerting/unified/extensions/CreateAlertFromPanelExposedComponent'
  );
  return { default: CreateAlertFromPanelExposedComponent };
});

const AddToDashboardFormExposedComponent = lazyExposedComponent(async () => {
  const { AddToDashboardFormExposedComponent } = await import(
    'app/features/dashboard-scene/addToDashboard/AddToDashboardFormExposedComponent'
  );
  return { default: AddToDashboardFormExposedComponent };
});

const OpenQueryLibraryExposedComponent = lazyExposedComponent(async () => {
  const { OpenQueryLibraryExposedComponent } = await import(
    'app/features/explore/QueryLibrary/OpenQueryLibraryExposedComponent'
  );
  return { default: OpenQueryLibraryExposedComponent };
});

const PrometheusQueryResultsContainer = lazyExposedComponent(async () => {
  const { PrometheusQueryResultsContainer } = await import(
    'app/features/explore/RawPrometheus/PrometheusQueryResultsContainer'
  );
  return { default: PrometheusQueryResultsContainer };
});

function initRegistries(apps: AppPluginConfig[]): PluginExtensionRegistries {
  const addedComponentsRegistry = new AddedComponentsRegistry(apps);
  const exposedComponentsRegistry = new ExposedComponentsRegistry(apps);
  const addedLinksRegistry = new AddedLinksRegistry(apps);
  const addedFunctionsRegistry = new AddedFunctionsRegistry(apps);
  return { addedComponentsRegistry, addedFunctionsRegistry, addedLinksRegistry, exposedComponentsRegistry };
}

function registerCoreExtensions({ addedLinksRegistry, exposedComponentsRegistry }: PluginExtensionRegistries) {
  // Registering core extension links
  addedLinksRegistry.register({
    pluginId: 'grafana',
    configs: getCoreExtensionConfigurations(),
  });

  // Registering core exposed components
  exposedComponentsRegistry.register({
    pluginId: 'grafana',
    configs: [
      {
        id: PluginExtensionExposedComponents.CentralAlertHistorySceneV1,
        title: 'Central alert history scene',
        description: 'Central alert history scene',
        component: CentralAlertHistorySceneExposedComponent,
      },
      {
        id: PluginExtensionExposedComponents.AddToDashboardFormV1,
        title: 'Add to dashboard form',
        description: 'Add to dashboard form',
        component: AddToDashboardFormExposedComponent,
      },
      {
        id: PluginExtensionExposedComponents.PrometheusQueryResultsV1,
        title: 'Prometheus query results',
        description: 'Display Prometheus query results with Table/Raw toggle',
        component: PrometheusQueryResultsContainer,
      },
      {
        id: PluginExtensionExposedComponents.CreateAlertFromPanelV1,
        title: 'Create alert from panel',
        description: 'Modal to create an alert rule from panel data',
        component: CreateAlertFromPanelExposedComponent,
      },
      {
        id: PluginExtensionExposedComponents.OpenQueryLibraryV1,
        title: 'Access to the Query Library',
        description: 'Access to the Query Library',
        component: OpenQueryLibraryExposedComponent,
      },
    ],
  });
}

async function initPluginExtensionRegistries(): Promise<PluginExtensionRegistries> {
  const apps = await getAppPluginMetas();
  const registries = initRegistries(apps);
  registerCoreExtensions(registries);

  return registries;
}

/**
 * Gets the plugin extension registries, initializing them on first call.
 * This function is safe to call concurrently - multiple simultaneous calls will
 * all receive the same Promise instance, ensuring only one initialization.
 * If initialization (including getAppPluginMetas) fails, the error is logged and
 * empty plugin extension registries are returned as a fallback.
 * @returns Promise resolving to the plugin extension registries
 */
export async function getPluginExtensionRegistries(): Promise<PluginExtensionRegistries> {
  return getCachedPromise(initPluginExtensionRegistries, { defaultValue: initRegistries([]) });
}
