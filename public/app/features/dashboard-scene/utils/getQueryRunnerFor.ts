import { SceneDataTransformer, SceneQueryRunner, type SceneObject } from '@grafana/scenes';

// Kept in its own leaf module so boot-loaded callers can use it without
// pulling the rest of the dashboard-scene utils (and the scene graph they
// import) into the initial bundle.
export function getQueryRunnerFor(sceneObject: SceneObject | undefined): SceneQueryRunner | undefined {
  if (!sceneObject) {
    return undefined;
  }

  const dataProvider = sceneObject.state.$data ?? sceneObject.parent?.state.$data;

  if (dataProvider instanceof SceneQueryRunner) {
    return dataProvider;
  }

  if (dataProvider instanceof SceneDataTransformer) {
    return getQueryRunnerFor(dataProvider);
  }

  return undefined;
}
