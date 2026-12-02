/**
 * Types for UI verification (docs/workflows/ot-loop-job.md § 14): the repo's `uiVerification`
 * config, the lazily booted UI server and what a task's worker is told about it.
 */

import type { UiVerifyReport } from '@openthrottle/openthrottle-agentic-ui-verify';

import type { TaskUiVerification } from './loop.ts';
import type { CommandSequenceResult } from './validation.ts';

/** @public */
export type UiVerificationAuth =
  { readonly kind: 'form'; readonly path: string } | { readonly kind: 'none' };

/**
 * @description The optional `uiVerification` block of `.openthrottle/ot-loop.json`.
 * @public
 */
export interface UiVerificationConfig {
  readonly auth: UiVerificationAuth;
  /** May contain `{uiPort}`, replaced by the worktree's allocated UI port. */
  readonly baseUrl: string;
  readonly readyPath: string;
  readonly serve: {
    readonly start: readonly string[];
    readonly stop: readonly string[];
  };
}

/** @public */
export type UiVerificationConfigRead =
  | { readonly config: UiVerificationConfig; readonly kind: 'ok' }
  | { readonly kind: 'absent' }
  | { readonly kind: 'invalid'; readonly message: string };

/**
 * @description What a task's worker is told about UI verification, carried on every attempt.
 * `none`: the task has no `ui:` line. `unavailable`: it has, but no server could be provided.
 * @public
 */
export type UiTaskVerification =
  | {
      readonly baseUrl: string;
      readonly evidenceDir: string;
      /** `evidenceDir` relative to the worktree: the form the worker prompt and result file use. */
      readonly evidenceRelativeDir: string;
      readonly kind: 'available';
      readonly storageStatePath: string | undefined;
    }
  | { readonly kind: 'none' }
  | { readonly kind: 'unavailable'; readonly reason: string };

/** @description The loop's view of the UI server: one answer per task, never throws. @public */
export interface LoopUiVerification {
  verificationFor(task: {
    readonly id: string;
    readonly requirements: readonly string[];
  }): Promise<UiTaskVerification>;
}

/** @public */
export type UiServerState =
  | { readonly kind: 'booting' }
  | { readonly kind: 'idle' }
  | {
      readonly baseUrl: string;
      readonly kind: 'ready';
      readonly storageStatePath: string | undefined;
    }
  | { readonly kind: 'unavailable'; readonly reason: string };

/** @public */
export type UiSignInResult =
  | { readonly kind: 'failed'; readonly reason: string }
  | { readonly kind: 'no_credentials' }
  | { readonly kind: 'ok' };

/**
 * @description Everything the controller needs from the outside world, injected so it is unit
 * testable. The orchestrator supplies node adapters.
 * @public
 */
export interface UiServerPorts {
  /** True when the branch adds a migration file (committed or not) since the merge-base. */
  readonly branchAddsMigration: () => Promise<boolean>;
  readonly clock: {
    now(): number;
    sleep(ms: number): Promise<void>;
  };
  readonly ensureDir: (path: string) => Promise<void>;
  /** HTTP status of a GET, or `undefined` when nothing answered. */
  readonly probe: (url: string) => Promise<number | undefined>;
  /** The worktree's allocated UI port, or `undefined` when it cannot be resolved. */
  readonly resolveUiPort: () => Promise<number | undefined>;
  readonly runStart: (
    commands: readonly string[],
  ) => Promise<CommandSequenceResult>;
  /** Must run even after a cancel, so it never honours the run's abort signal. */
  readonly runStop: (
    commands: readonly string[],
  ) => Promise<CommandSequenceResult>;
  readonly say: (message: string) => void;
  /** Signs in as the seeded user and writes a storage state to `storageStatePath`. */
  readonly signIn: (input: {
    readonly authPath: string;
    readonly baseUrl: string;
    readonly storageStatePath: string;
  }) => Promise<UiSignInResult>;
}

/** @public */
export interface UiServerControllerOptions {
  readonly config: UiVerificationConfig;
  readonly ports: UiServerPorts;
  readonly readyTimeoutMs: number;
  readonly signal: AbortSignal;
  readonly worktreeRoot: string;
}

/** @public */
export interface UiServerController extends LoopUiVerification {
  /** Runs `serve.stop` once if boot ever began; idempotent, never throws. */
  teardown(): Promise<void>;
}

/**
 * @description One verified task's record for the PR body (§ 14): which task, its `ui:` lines, the
 * recorded outcome, and the parsed report when the evidence directory held one.
 * @public
 */
export interface UiVerificationRecord {
  readonly outcome: TaskUiVerification;
  readonly report: UiVerifyReport | undefined;
  readonly taskId: string;
  readonly taskTitle: string;
  readonly uiLines: readonly string[];
}
