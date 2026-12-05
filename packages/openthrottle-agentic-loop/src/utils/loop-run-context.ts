import type { UiVerifyReport } from '@openthrottle/openthrottle-agentic-ui-verify';

import type { LoopDeps } from '../types/loop.ts';
import type { UiVerificationRecord } from '../types/ui-verification.ts';

/** @description Mutable per-run bookkeeping; never exposed outside the package. */
export interface LoopRunTracker {
  /** 1-based worker invocation count of the current task; `undefined` outside a task. */
  attempt: number | undefined;
  readonly completedTaskIds: string[];
  currentTaskId: string | undefined;
  guidance: readonly string[];
  /** Ids of the messages already in `guidance`, so a message is folded in once. */
  readonly guidanceMessageIds: Set<string>;
  /** The previous task's session, ended at the next boundary. */
  sessionId: string | undefined;
  taskStartedAt: number;
  /** Parsed `report.json` per task id, from the latest judged attempt (§ 14). */
  readonly uiReports: Map<string, UiVerifyReport>;
}

export interface LoopRunContext {
  readonly deps: LoopDeps;
  readonly maxRetries: number;
  readonly mcpServerNames: readonly string[];
  readonly planId: string;
  readonly tracker: LoopRunTracker;
  /** The caller-owned sink `RunOtLoopOptions.uiRecords`. */
  readonly uiRecords: UiVerificationRecord[];
}
