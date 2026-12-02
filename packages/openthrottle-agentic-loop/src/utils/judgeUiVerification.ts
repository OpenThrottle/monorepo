import { fillTemplate } from '@openthrottle/nodejs-utils';

import {
  UI_SUMMARY_NOT_VERIFIED,
  UI_SUMMARY_VERIFIED,
  UI_VERIFICATION_NO_REPORT_REASON,
} from '../data/ui-verification.ts';
import type {
  LoopTask,
  TaskUiVerification,
  WorkerVerification,
} from '../types/loop.ts';
import { getUiRequirements } from './uiRequirements.ts';

/**
 * @description What the job concludes from a done result's `verification` for one task (§ 14).
 * `failed` fails the attempt; `recorded` completes the task and ends its summary with `summaryLine`;
 * `not_applicable` is a task without `ui:` lines, which ignores any `verification` field.
 */
export type UiVerificationJudgement =
  | { readonly kind: 'failed'; readonly outcome: TaskUiVerification }
  | { readonly kind: 'not_applicable' }
  | {
      readonly kind: 'recorded';
      readonly outcome: TaskUiVerification;
      readonly summaryLine: string;
    };

/**
 * @description Judges a done result's optional `verification` against the task's `ui:` lines: passed
 * records a `Browser-verified: <n> ui line(s)` line, unavailable (or no report at all) records
 * `Not browser-verified: <reason>` and still completes, failed fails the attempt.
 */
export const judgeUiVerification = (
  task: Pick<LoopTask, 'requirements'>,
  verification: WorkerVerification | undefined,
): UiVerificationJudgement => {
  const count = getUiRequirements(task.requirements).length;

  if (count === 0) {
    return { kind: 'not_applicable' };
  }

  if (verification?.status === 'failed') {
    const { evidence, reason } = verification;

    return { kind: 'failed', outcome: { evidence, reason, status: 'failed' } };
  }

  if (verification?.status === 'passed') {
    const { evidence, reason } = verification;

    return {
      kind: 'recorded',
      outcome: { evidence, reason, status: 'passed' },
      summaryLine: fillTemplate(UI_SUMMARY_VERIFIED, {
        count: String(count),
      }),
    };
  }

  const reason = verification?.reason ?? UI_VERIFICATION_NO_REPORT_REASON;

  return {
    kind: 'recorded',
    outcome: {
      evidence: verification?.evidence ?? [],
      reason,
      status: 'unavailable',
    },
    summaryLine: fillTemplate(UI_SUMMARY_NOT_VERIFIED, { reason }),
  };
};
