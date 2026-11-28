import type { AtifTrajectory } from '@openthrottle/openthrottle-agentic-utils';

/**
 * @description What a plan-task code grader reads: the trajectory under grade and the earlier
 * segments of the same plan session, oldest first. Only F11 reads `priorSegments` today (an approval
 * can sit in an earlier segment); pass `[]` when there are none.
 * @public
 */
export interface GradingSubject {
  readonly priorSegments: readonly AtifTrajectory[];
  readonly trajectory: AtifTrajectory;
}
