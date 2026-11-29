import { toErrorMessage } from '@openthrottle/nodejs-utils';

import { LOOP_PLAN_STATUS } from '../data/loop.ts';
import { REVIEW_TASK_CATEGORY } from '../data/review.ts';
import type {
  GitHeadState,
  LoopDeps,
  LoopOutcome,
  LoopTask,
} from '../types/loop.ts';
import type {
  ConventionReviewer,
  ConventionReviewReport,
  ConventionReviewRunResult,
  ReviewFinding,
  ReviewPassResult,
  ReviewResult,
} from '../types/review.ts';
import { buildReviewFixTasks } from './buildReviewFixTasks.ts';

/** @public */
export interface RunConventionReviewOptions {
  readonly deps: LoopDeps;
  readonly mergeBase: string;
  readonly planId: string;
  /** Runs the whole-plan validation again; `red` is the caller's to record. */
  readonly rerunFinalValidation: () => Promise<'aborted' | 'green' | 'red'>;
  /** Runs the loop again over the reopened plan (the fix tasks). */
  readonly rerunLoop: () => Promise<LoopOutcome>;
  /** Hard reset plus clean to the sha, keeping `.ot-loop/`. */
  readonly resetTree: (sha: string) => Promise<void>;
  readonly reviewer: ConventionReviewer;
  readonly signal: AbortSignal;
  readonly skillPath: string;
}

type PassRead =
  | { readonly kind: 'aborted' }
  | { readonly kind: 'failed'; readonly reason: string }
  | { readonly kind: 'ok'; readonly result: ReviewResult };

const REVIEW_TASK: LoopTask = {
  category: REVIEW_TASK_CATEGORY,
  createdAt: '',
  description: 'Convention review of the branch.',
  id: 'convention-review',
  requirements: [],
  sortOrder: 0,
  status: 'IN_PROGRESS',
  title: 'Convention review',
};

const narrate = async (
  options: RunConventionReviewOptions,
  message: string,
): Promise<void> => {
  try {
    await options.deps.client.narrate({
      attempt: undefined,
      message: `convention review: ${message}`,
      taskId: undefined,
    });
  } catch {
    // Narration is best effort.
  }
};

const cancelledRun = (
  report: ConventionReviewReport,
): ConventionReviewRunResult => {
  return {
    kind: 'loop',
    outcome: { kind: 'cancelled', taskId: undefined },
    report,
  };
};

/** @description A reviewer must not change anything: restore HEAD if it moved, then reset the tree to it. */
const guardReadOnly = async (
  options: RunConventionReviewOptions,
  before: GitHeadState,
): Promise<void> => {
  const after = await options.deps.git.head();

  if (after.sha !== before.sha || after.branch !== before.branch) {
    await narrate(
      options,
      `warning: the reviewer moved HEAD from ${before.sha} to ${after.sha}; restoring it`,
    );
    await options.deps.git.restoreHead(before);
  }

  await options.resetTree(before.sha);
};

const runPass = async (
  options: RunConventionReviewOptions,
  pass: 1 | 2,
): Promise<ReviewPassResult> => {
  const before = await options.deps.git.head();
  let result: ReviewPassResult;

  try {
    result = await options.reviewer.review({
      mergeBase: options.mergeBase,
      model: options.deps.modelFor(REVIEW_TASK),
      pass,
      signal: options.signal,
      skillPath: options.skillPath,
    });
  } catch (error) {
    result = { kind: 'error', message: toErrorMessage(error) };
  }

  await guardReadOnly(options, before);

  return result;
};

const describeFailure = (result: ReviewPassResult): string | undefined => {
  if (result.kind === 'missing') {
    return `the reviewer wrote no result file`;
  }

  if (result.kind === 'malformed') {
    return `the result file was malformed: ${result.error}`;
  }

  if (result.kind === 'error') {
    return `the reviewer failed: ${result.message}`;
  }

  if (result.kind === 'usage_limited') {
    return `the agent hit a usage limit during the review`;
  }

  if (result.kind === 'ok' && result.result.status === 'failed') {
    return `the reviewer reported failure: ${result.result.reason}`;
  }

  return undefined;
};

const readPass = async (
  options: RunConventionReviewOptions,
  pass: 1 | 2,
): Promise<PassRead> => {
  const result = await runPass(options, pass);

  if (result.kind === 'aborted') {
    return { kind: 'aborted' };
  }

  const failure = describeFailure(result);

  if (failure !== undefined || result.kind !== 'ok') {
    const reason = failure ?? `the review produced no result`;

    await narrate(options, `pass ${pass} did not complete: ${reason}`);

    return { kind: 'failed', reason };
  }

  return { kind: 'ok', result: result.result };
};

const fixFindingsOf = (result: ReviewResult): readonly ReviewFinding[] => {
  return result.findings.filter((entry) => entry.severity === 'fix_before_pr');
};

const suggestionsOf = (result: ReviewResult): readonly ReviewFinding[] => {
  return result.findings.filter((entry) => entry.severity === 'suggestion');
};

const toReport = (input: {
  readonly outOfScope: readonly string[];
  readonly stillFiring: readonly ReviewFinding[];
  readonly suggestions: readonly ReviewFinding[];
}): ConventionReviewReport => {
  const { outOfScope, stillFiring, suggestions } = input;

  return {
    clean: stillFiring.length === 0 && suggestions.length === 0,
    kind: 'reviewed',
    outOfScope,
    stillFiring,
    suggestions,
  };
};

const secondPass = async (
  options: RunConventionReviewOptions,
  input: {
    readonly first: ReviewResult;
    readonly outcome: LoopOutcome;
    readonly overflow: readonly ReviewFinding[];
  },
): Promise<ConventionReviewRunResult> => {
  const second = await readPass(options, 2);

  if (second.kind === 'aborted') {
    return cancelledRun({ kind: 'failed', reason: `cancelled during review` });
  }

  if (second.kind === 'failed') {
    return {
      kind: 'loop',
      outcome: input.outcome,
      report: { kind: 'failed', reason: second.reason },
    };
  }

  const outOfScope = [
    ...new Set([...input.first.outOfScope, ...second.result.outOfScope]),
  ];

  return {
    kind: 'loop',
    outcome: input.outcome,
    report: toReport({
      outOfScope,
      stillFiring: [...input.overflow, ...fixFindingsOf(second.result)],
      suggestions: suggestionsOf(second.result),
    }),
  };
};

const fixAndRecheck = async (
  options: RunConventionReviewOptions,
  first: ReviewResult,
  fixes: readonly ReviewFinding[],
): Promise<ConventionReviewRunResult> => {
  const { client } = options.deps;
  const { overflow, tasks } = buildReviewFixTasks(fixes);
  const unfixed = toReport({
    outOfScope: first.outOfScope,
    stillFiring: fixes,
    suggestions: suggestionsOf(first),
  });

  await narrate(
    options,
    `${fixes.length} finding(s) to fix before the PR: creating ${tasks.length} task(s)`,
  );
  // The last task's COMPLETED flip already closed the plan.
  await client.updatePlanStatus({
    planId: options.planId,
    status: LOOP_PLAN_STATUS.PENDING,
  });
  await client.updatePlanStatus({
    planId: options.planId,
    status: LOOP_PLAN_STATUS.IN_PROGRESS,
  });
  await client.createFollowUps({
    followUps: tasks,
    planId: options.planId,
  });

  const outcome = await options.rerunLoop();

  if (outcome.kind !== 'complete') {
    return { kind: 'loop', outcome, report: unfixed };
  }

  const validation = await options.rerunFinalValidation();

  if (validation === 'aborted') {
    return cancelledRun(unfixed);
  }

  if (validation === 'red') {
    return { kind: 'final_validation_red', report: unfixed };
  }

  return secondPass(options, { first, outcome, overflow });
};

/**
 * @description The convention review (docs/workflows/ot-loop-job.md § 13): pass 1; on
 * `fix_before_pr` findings it reopens the plan, creates the capped fix tasks, re-runs the loop and
 * the final validation, then runs pass 2, which creates no tasks. Every pass is guarded read-only.
 * A failed pass is a `failed` report and never blocks; an aborted pass is a cancel. Returns
 * `unchanged` when no fix task was needed, so the caller keeps its own outcome.
 * @public
 */
export const runConventionReview = async (
  options: RunConventionReviewOptions,
): Promise<ConventionReviewRunResult> => {
  const first = await readPass(options, 1);

  if (first.kind === 'aborted') {
    return cancelledRun({ kind: 'failed', reason: `cancelled during review` });
  }

  if (first.kind === 'failed') {
    return {
      kind: 'unchanged',
      report: { kind: 'failed', reason: first.reason },
    };
  }

  const fixes = fixFindingsOf(first.result);

  if (fixes.length === 0) {
    return {
      kind: 'unchanged',
      report: toReport({
        outOfScope: first.result.outOfScope,
        stillFiring: [],
        suggestions: suggestionsOf(first.result),
      }),
    };
  }

  return fixAndRecheck(options, first.result, fixes);
};
