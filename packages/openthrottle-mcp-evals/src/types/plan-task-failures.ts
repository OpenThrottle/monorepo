import type { PlanTaskFailureTypesValue } from '@openthrottle/agentic-evals';

/**
 * @description One case of the plan-task failures suite: a stored, human-labelled trajectory. A
 * `fail` case is one of the round-3 human fails; a `pass` case is a contrast the code graders must
 * not fire on, filed under the failure type it contrasts.
 * @public
 */
export interface PlanTaskFailureCase {
  readonly failureType: PlanTaskFailureTypesValue;
  readonly humanVerdict: 'fail' | 'pass';
  readonly split: 'dev' | 'test';
  readonly trajectoryId: string;
}
