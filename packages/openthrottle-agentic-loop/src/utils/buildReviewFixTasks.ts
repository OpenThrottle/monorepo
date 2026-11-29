import {
  REVIEW_FIX_TASK_CATEGORY,
  REVIEW_FIX_TASK_SCOPE_LINE,
  REVIEW_FIX_TASK_TITLE_MAX_CHARS,
  REVIEW_FIX_TASKS_MAX,
} from '../data/review.ts';
import type { LoopFollowUp } from '../types/loop.ts';
import type { ReviewFinding } from '../types/review.ts';

/** @public */
export interface ReviewFixTasks {
  /** Findings past the cap; they go to the PR body as still firing. */
  readonly overflow: readonly ReviewFinding[];
  readonly tasks: readonly LoopFollowUp[];
}

const toTask = (finding: ReviewFinding): LoopFollowUp => {
  const title = `Fix review finding ${finding.id} at ${finding.location}`;
  const lines = [finding.message];

  if (finding.rule !== null) {
    lines.push(`Rule: ${finding.rule}`);
  }

  lines.push(REVIEW_FIX_TASK_SCOPE_LINE);

  return {
    category: REVIEW_FIX_TASK_CATEGORY,
    description: lines.join('\n\n'),
    title: title.slice(0, REVIEW_FIX_TASK_TITLE_MAX_CHARS),
  };
};

/**
 * @description One `PENDING` fix task per finding, up to `cap` (docs/workflows/ot-loop-job.md § 13);
 * the rest come back as `overflow`.
 * @public
 */
export const buildReviewFixTasks = (
  findings: readonly ReviewFinding[],
  cap: number = REVIEW_FIX_TASKS_MAX,
): ReviewFixTasks => {
  return {
    overflow: findings.slice(cap),
    tasks: findings.slice(0, cap).map(toTask),
  };
};
