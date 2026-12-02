/**
 * Narrow dependency interfaces and value types for the OT Loop parent state machine.
 *
 * The loop is a pure function over these; real implementations (GraphQL client, driver runner,
 * validator, git) plug in from other packages and the server.
 */

import type { LoopPlanStatusValue, LoopTaskStatusValue } from '../data/loop.ts';
import type {
  LoopUiVerification,
  UiTaskVerification,
  UiVerificationRecord,
} from './ui-verification.ts';

/** @public */
export interface LoopTask {
  readonly category: string | null;
  readonly createdAt: string;
  readonly description: string;
  readonly id: string;
  readonly requirements: readonly string[];
  readonly sortOrder: number;
  readonly status: LoopTaskStatusValue;
  readonly title: string;
}

/** @public */
export interface LoopFollowUp {
  readonly category: string | null;
  readonly description: string;
  readonly title: string;
}

// ---------------------------------------------------------------------------
// Worker result (docs/workflows/ot-loop-job.md § 5)
// ---------------------------------------------------------------------------

/**
 * @description What the worker reports about checking a task's `ui:` lines in a browser (§ 14).
 * @public
 */
export interface WorkerVerification {
  /** Up to 20 paths under `.ot-loop/evidence/`, relative to the worktree root. */
  readonly evidence: readonly string[];
  readonly kind: 'ui';
  /** 1-2000 characters. */
  readonly reason: string;
  readonly status: 'failed' | 'passed' | 'unavailable';
}

/** @public */
export interface WorkerResult {
  readonly commitMessage: string | null;
  readonly followUps: readonly LoopFollowUp[];
  readonly reason: string;
  readonly status: 'blocked' | 'done' | 'skipped';
  /** `undefined` when the worker omitted the optional field. */
  readonly verification: WorkerVerification | undefined;
}

/**
 * @description A task's recorded UI verification outcome, carried to the PR body (§ 14): the
 * worker's report, or `unavailable` when the job substituted one.
 * @public
 */
export interface TaskUiVerification {
  readonly evidence: readonly string[];
  readonly reason: string;
  readonly status: 'failed' | 'passed' | 'unavailable';
}

/** @public */
export type WorkerResultRead =
  | { readonly kind: 'malformed'; readonly error: string }
  | { readonly kind: 'missing' }
  | { readonly kind: 'ok'; readonly result: WorkerResult };

/**
 * @description What one worker invocation produced: a result-file read, or an abnormal end.
 * @public
 */
export type WorkerAttemptResult =
  | WorkerResultRead
  | { readonly kind: 'aborted' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'usage_limited' };

/** @public */
export type AttemptFailure =
  | { readonly kind: 'commit'; readonly output: string }
  | {
      readonly evidence: readonly string[];
      readonly kind: 'ui-verification';
      readonly reason: string;
    }
  | {
      readonly kind: 'validation';
      readonly command: string;
      readonly exitCode: number;
      readonly tail: string;
    }
  | { readonly kind: 'worker'; readonly message: string };

/** @public */
export interface WorkerAttemptInput {
  /** 1-based worker invocation count for this task; retries and the commit-fix attempt count. */
  readonly attempt: number;
  /** Run-scoped operator guidance, oldest first; empty when none was claimed yet. */
  readonly guidance: readonly string[];
  readonly model: string | undefined;
  readonly previousFailure: AttemptFailure | undefined;
  readonly signal: AbortSignal;
  readonly task: LoopTask;
  /** Whether a browser-verifiable UI server is available for this task (§ 14); carried for the worker env and prompt. */
  readonly uiVerification: UiTaskVerification;
}

/** @public */
export interface WorkerRunner {
  run(input: WorkerAttemptInput): Promise<WorkerAttemptResult>;
}

// ---------------------------------------------------------------------------
// Validator
// ---------------------------------------------------------------------------

/** @public */
export type ValidationResult =
  | { readonly kind: 'aborted' }
  | { readonly kind: 'green' }
  | {
      readonly kind: 'red';
      readonly command: string;
      readonly exitCode: number;
      readonly tail: string;
    };

/** @public */
export interface LoopValidator {
  validate(input: {
    readonly attempt: number;
    readonly signal: AbortSignal;
    readonly task: LoopTask;
    readonly taskStartSha: string;
  }): Promise<ValidationResult>;
}

// ---------------------------------------------------------------------------
// Git
// ---------------------------------------------------------------------------

/** @public */
export interface GitHeadState {
  readonly branch: string;
  readonly sha: string;
}

/** @public */
export type GitCommitResult =
  | { readonly kind: 'committed'; readonly sha: string }
  | { readonly kind: 'failed'; readonly output: string }
  | { readonly kind: 'nothing_to_commit' };

/**
 * @description What discarding a task's changes saved: the `git diff --stat` summary of the
 * patch (empty when the task left nothing), which the loop posts to plan output (§ 5).
 * @public
 */
export interface DiscardTaskChangesResult {
  readonly statSummary: string;
}

/** @public */
export interface LoopGit {
  /** Commit with the message (or a fallback) plus Plan-Id/Task-Id footers. */
  commit(input: {
    readonly commitMessage: string | null;
    readonly planId: string;
    readonly task: LoopTask;
  }): Promise<GitCommitResult>;
  /** Save the task's changes as a patch, then restore the worktree to the task start sha. */
  discardTaskChanges(input: {
    readonly taskId: string;
    readonly taskStartSha: string;
  }): Promise<DiscardTaskChangesResult>;
  head(): Promise<GitHeadState>;
  /** Check out the run branch and `reset --soft` to the sha (keeps changes, drops commits). */
  restoreHead(input: GitHeadState): Promise<void>;
}

// ---------------------------------------------------------------------------
// OT client, clock, cancel
// ---------------------------------------------------------------------------

/** @public */
export interface LoopInboxMessage {
  readonly body: string;
  readonly id: string;
}

/** @public */
export interface LoopClient {
  /** Claim the plan inbox once; returns the claimed messages (STEERs first, oldest first). */
  claimInbox(input: {
    readonly taskId: string;
  }): Promise<readonly LoopInboxMessage[]>;
  createFollowUps(input: {
    readonly followUps: readonly LoopFollowUp[];
    readonly planId: string;
  }): Promise<void>;
  endWorkSession(sessionId: string): Promise<void>;
  getPlanStatus(planId: string): Promise<string>;
  /**
   * Messages already DELIVERED to this run, oldest first: the job's own claims and those an
   * in-worker hook claimed mid-attempt. Empty when the run has no `plan_runs` row.
   */
  listRunDeliveredMessages(): Promise<readonly LoopInboxMessage[]>;
  listTasks(planId: string): Promise<readonly LoopTask[]>;
  narrate(input: {
    /** Attempt number for task-scoped lines inside a task; `undefined` otherwise. */
    readonly attempt: number | undefined;
    readonly message: string;
    readonly taskId: string | undefined;
  }): Promise<void>;
  /** Opens a per-task work session declaring the model; returns its id. */
  startWorkSession(input: {
    readonly model: string | undefined;
    readonly planId: string;
    readonly taskId: string;
  }): Promise<string>;
  updatePlanStatus(input: {
    readonly planId: string;
    readonly status: LoopPlanStatusValue;
  }): Promise<void>;
  updateTask(input: {
    readonly status: LoopTaskStatusValue;
    readonly summary: string | undefined;
    readonly taskId: string;
  }): Promise<void>;
}

/** @public */
export interface LoopCancel {
  /** Durable cancel poll plus the in-memory signal. */
  isCancelled(): Promise<boolean>;
  readonly signal: AbortSignal;
}

/** @public */
export interface LoopClock {
  now(): number;
}

/** @public */
export interface LoopDeps {
  readonly cancel: LoopCancel;
  readonly client: LoopClient;
  readonly clock: LoopClock;
  readonly git: LoopGit;
  /** Routed model for a task (docs § 8); undefined declares no model. */
  readonly modelFor: (task: LoopTask) => string | undefined;
  /** The lazily booted UI server (§ 14); `undefined` when the repo configures none. */
  readonly ui: LoopUiVerification | undefined;
  readonly validator: LoopValidator;
  readonly worker: WorkerRunner;
}

/** @public */
export interface RunOtLoopOptions {
  readonly deps: LoopDeps;
  /** Default 2, clamped 0..5. */
  readonly maxRetries: number | undefined;
  /**
   * Names of the MCP servers the run's worker may call (docs/workflows/ot-loop-job.md § 14), already
   * pre-approved on the driver. Carried for the worker prompt; the loop itself never reads it.
   */
  readonly mcpServerNames: readonly string[];
  readonly planId: string;
  /** Task-centric mode: only this task is selected and scoped for the close. */
  readonly taskId: string | undefined;
  /**
   * Caller-owned sink: the loop appends one record per task with `ui:` lines once its verification
   * is recorded (§ 14). The caller keeps the array across loop re-runs and hands it to finalize for
   * the PR body.
   */
  readonly uiRecords: UiVerificationRecord[];
}

/**
 * @description What the loop reports; the caller maps it to finalize
 * (`workflow_complete` / `workflow_tasks_blocked`), cancelled, usage-limited or failed.
 * @public
 */
export type LoopOutcome =
  | { readonly kind: 'cancelled'; readonly taskId: string | undefined }
  | { readonly kind: 'complete'; readonly completedTaskIds: readonly string[] }
  | { readonly kind: 'failed'; readonly reason: string }
  | {
      readonly kind: 'tasks_blocked';
      readonly blockedTaskIds: readonly string[];
    }
  | { readonly kind: 'usage_limited'; readonly taskId: string };
