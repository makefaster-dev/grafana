import { type TypedVariableModel } from '@grafana/data';
import { type SceneObject } from '@grafana/scenes';

export type VariablesCompatibilityFn = (sceneObject: SceneObject) => TypedVariableModel[];

// Registry indirection so template_srv (loaded at boot) does not statically
// import the dashboard-scene graph. The implementation is registered by the
// modules that set window.__grafanaSceneContext, so it is always available
// by the time a scene context exists.
let impl: VariablesCompatibilityFn | undefined;

export function setVariablesCompatibilityImpl(fn: VariablesCompatibilityFn) {
  impl = fn;
}

export function getVariablesCompatibilityImpl(): VariablesCompatibilityFn | undefined {
  return impl;
}
