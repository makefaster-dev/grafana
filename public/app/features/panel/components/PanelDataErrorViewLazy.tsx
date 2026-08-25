import { Suspense, lazy } from 'react';

import { type PanelDataErrorViewProps } from '@grafana/runtime';

// Loaded lazily so the boot bundle does not pull in the panel editor and
// dashboard-scene graph this view depends on; it only renders when a panel
// hits a data error.
export function PanelDataErrorViewLazy(props: PanelDataErrorViewProps) {
  return (
    <Suspense fallback={null}>
      <Component {...props} />
    </Suspense>
  );
}

const Component = lazy(async () => {
  const { PanelDataErrorView } = await import(
    /* webpackChunkName: "PanelDataErrorView" */ './PanelDataErrorView'
  );
  return { default: PanelDataErrorView };
});
