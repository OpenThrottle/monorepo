import { fillTemplate } from '@openthrottle/nodejs-utils';
import type { UiVerifyReport } from '@openthrottle/openthrottle-agentic-ui-verify';

import {
  UI_NARRATION_FAILED,
  UI_NARRATION_PASSED,
  UI_NARRATION_REPORT_SUFFIX,
  UI_NARRATION_UNAVAILABLE,
} from '../data/ui-verification.ts';
import type { TaskUiVerification } from '../types/loop.ts';
import { firstLine } from './describeAttemptFailure.ts';

/** @description What {@link describeUiVerification} needs to word one task's plan-output line. */
export interface DescribeUiVerificationInput {
  /** 1-based worker attempt that was judged. */
  readonly attempt: number;
  readonly outcome: TaskUiVerification;
  /** The task's parsed `report.json`; `undefined` when the evidence dir held none. */
  readonly report: UiVerifyReport | undefined;
  /** How many `ui:` lines the task has. */
  readonly uiLineCount: number;
}

const wordOutcome = (input: DescribeUiVerificationInput): string => {
  const { attempt, outcome, uiLineCount } = input;
  const reason = firstLine(outcome.reason);

  switch (outcome.status) {
    case 'passed':
      return fillTemplate(UI_NARRATION_PASSED, { count: String(uiLineCount) });
    case 'failed':
      return fillTemplate(UI_NARRATION_FAILED, {
        attempt: String(attempt),
        reason,
      });
    case 'unavailable':
      return fillTemplate(UI_NARRATION_UNAVAILABLE, { reason });
  }
};

/**
 * @description The plan-output line narrated when a task's verification is judged (§ 14):
 * `ui verify: passed — <n> ui line(s)`, `ui verify: failed (attempt <k>) — <reason first line>` or
 * `ui verify: unavailable — <reason>`, plus `, <passed>/<total> paths, <errors> console errors` when
 * the evidence directory had a readable `report.json`.
 */
export const describeUiVerification = (
  input: DescribeUiVerificationInput,
): string => {
  const { report } = input;
  const line = wordOutcome(input);

  if (report === undefined) {
    return line;
  }

  const suffix = fillTemplate(UI_NARRATION_REPORT_SUFFIX, {
    errors: String(
      report.paths.reduce((sum, entry) => sum + entry.consoleErrors.length, 0),
    ),
    passed: String(report.paths.filter((entry) => entry.passed).length),
    total: String(report.paths.length),
  });

  return `${line}${suffix}`;
};
