import type {
  WorkflowCorrelation,
  WorkflowLifecycleDispatcher,
} from '@openthrottle/openthrottle-agentic-utils';

import type { ProvisionedPlanRunWorktree } from '../../../services/plan-run-worktree-provision/plan-run-worktree-provision.types.ts';
import type { RunPlanOrchestratorJobData } from '../../plans/plans.types.ts';

/**
 * @description The parameters `PlansProcessor` hands the OT Loop runner.
 */
export interface RunOtLoopJobParams {
  readonly correlation?: WorkflowCorrelation;
  readonly jobData: RunPlanOrchestratorJobData;
  /** Accepted for the shared runner contract; OT Loop emits no per-iteration lifecycle events in v1 (§ 9). */
  readonly lifecycleDispatcher?: WorkflowLifecycleDispatcher;
  /** Called once when the run was provisioned into its own worktree, so the worker can tear it down. */
  readonly onWorktreeProvisioned?: (
    worktree: ProvisionedPlanRunWorktree,
  ) => void;
  readonly signal?: AbortSignal;
  /** The processor's run work-session id; carried on status writes, never ended by the loop. */
  readonly workSessionId?: string | null;
}

/** @description The review's merge-base with the fetched base branch, or why there is nothing to review. */
export type ReviewMergeBaseResult =
  | { readonly kind: 'ok'; readonly mergeBase: string }
  | { readonly kind: 'skipped'; readonly reason: string };

/** @description Lines of a `git` listing, or why the command failed. */
export type GitLinesResult =
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'ok'; readonly lines: readonly string[] };
