import { AlertState } from '@grafana/data';
import { PromAlertingRuleState } from 'app/types/unified-alerting-dto';

// Kept in its own leaf module so callers outside dashboard-scene (e.g. the
// dashboard query runner loaded at boot) can use it without pulling the whole
// scene data layer into their bundle.
export function promAlertStateToAlertState(state: PromAlertingRuleState): AlertState {
  if (state === PromAlertingRuleState.Firing) {
    return AlertState.Alerting;
  } else if (state === PromAlertingRuleState.Pending) {
    return AlertState.Pending;
  }
  return AlertState.OK;
}
