import type {
  PlanTaskCodeGraderIdsValue,
  PlanTaskFailureTypesValue,
} from '@openthrottle/agentic-evals';

/**
 * @description One rater's label on one stored trajectory, with the plan run that holds its earlier
 * segments.
 * @public
 */
export interface LabelledTrajectory {
  readonly failureType: string | null;
  readonly planRunId: string;
  readonly trajectoryId: string;
  readonly updatedAt: string;
  readonly verdict: 'fail' | 'pass';
}

/**
 * @description A labelled trajectory and the code graders that fired on it.
 * @public
 */
export interface GradedLabel {
  readonly fired: readonly PlanTaskCodeGraderIdsValue[];
  readonly label: LabelledTrajectory;
}

/**
 * @description One code grader against the human labels. A positive is a human fail whose
 * `failure_type` maps to the grader's failure type; a fire on anything else is a false positive,
 * split into human passes and human fails of another type. `precision` is null when the grader never
 * fired and `recall` when no label is a positive.
 * @public
 */
export interface GraderScore {
  readonly failureType: PlanTaskFailureTypesValue;
  readonly falseNegativeIds: readonly string[];
  readonly falsePositiveOnOtherFailIds: readonly string[];
  readonly falsePositiveOnPassIds: readonly string[];
  readonly graderId: PlanTaskCodeGraderIdsValue;
  readonly graderVersion: string;
  readonly precision: number | null;
  readonly recall: number | null;
  readonly truePositiveIds: readonly string[];
}
