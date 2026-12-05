/**
 * Pure builders for the `## Browser verification` section of the OT Loop PR body
 * (docs/workflows/ot-loop-job.md § 14, "Evidence").
 */

import { fillTemplate } from '@openthrottle/nodejs-utils';

import {
  UI_PR_EVIDENCE_LABEL,
  UI_PR_HEADING,
  UI_PR_LINES_LABEL,
  UI_PR_NOT_VERIFIED_HEADING,
  UI_PR_PATH_LABEL,
  UI_PR_REASON_LABEL,
  UI_PR_SCREENSHOTS_NOTE,
  UI_PR_STATUS_LABELS,
} from '../data/ui-verification.ts';
import type { UiVerificationRecord } from '../types/ui-verification.ts';

const oneLine = (text: string): string => {
  return text.replace(/\s+/g, ' ').trim();
};

/** @description Worker-reported screenshots first, then the report's, each once, in order. */
const evidencePaths = (record: UiVerificationRecord): string[] => {
  const fromReport = (record.report?.paths ?? []).flatMap((entry) => {
    return entry.screenshot === null ? [] : [entry.screenshot];
  });

  return [...new Set([...record.outcome.evidence, ...fromReport])];
};

const pathBullets = (record: UiVerificationRecord): string[] => {
  return (record.report?.paths ?? []).map((entry) => {
    return fillTemplate(UI_PR_PATH_LABEL, {
      errors: String(entry.consoleErrors.length),
      path: oneLine(entry.path),
      result: entry.passed ? 'passed' : 'failed',
    });
  });
};

const taskBlock = (record: UiVerificationRecord): string => {
  const lines = [
    `### ${oneLine(record.taskTitle)}`,
    '',
    `- status: ${UI_PR_STATUS_LABELS[record.outcome.status]}`,
    UI_PR_LINES_LABEL,
    ...record.uiLines.map((line) => `  - ${oneLine(line)}`),
  ];
  const evidence = evidencePaths(record);

  if (evidence.length > 0) {
    const paths = evidence.map((path) => `\`${path}\``).join(', ');

    lines.push(fillTemplate(UI_PR_EVIDENCE_LABEL, { paths }));
  }

  lines.push(...pathBullets(record));

  if (record.outcome.status !== 'passed') {
    lines.push(
      fillTemplate(UI_PR_REASON_LABEL, {
        reason: oneLine(record.outcome.reason),
      }),
    );
  }

  return lines.join('\n');
};

const notVerifiedList = (records: readonly UiVerificationRecord[]): string => {
  const items = records.map((record) => {
    const lines = record.uiLines.map((line) => `  - ${oneLine(line)}`);

    return [`- ${oneLine(record.taskTitle)}`, ...lines].join('\n');
  });

  return [UI_PR_NOT_VERIFIED_HEADING, '', ...items].join('\n');
};

/**
 * @description The `## Browser verification` section: one block per verified task (status, `ui:`
 * lines, evidence, per-path results and console-error counts when a report was found, the reason
 * when not passed), then the explicit list of tasks nobody browser-verified. A task recorded twice
 * (a re-run of the loop) keeps its latest record. `undefined` when no task had `ui:` lines.
 * @public
 */
export const buildUiVerificationSection = (
  records: readonly UiVerificationRecord[],
): string | undefined => {
  const latest = [
    ...new Map(records.map((record) => [record.taskId, record])).values(),
  ];

  if (latest.length === 0) {
    return undefined;
  }

  const unavailable = latest.filter(
    (record) => record.outcome.status === 'unavailable',
  );
  const blocks = [
    UI_PR_HEADING,
    UI_PR_SCREENSHOTS_NOTE,
    ...latest.map(taskBlock),
  ];

  if (unavailable.length > 0) {
    blocks.push(notVerifiedList(unavailable));
  }

  return blocks.join('\n\n');
};

/**
 * @description Appends the Browser verification section to host prose; no records leaves the body
 * alone. `body` is the host prose only: no markers and no Plan-Id/Task-Id footer.
 * @public
 */
export const withUiVerification = (params: {
  readonly body: string;
  readonly uiVerifications: readonly UiVerificationRecord[];
}): string => {
  const section = buildUiVerificationSection(params.uiVerifications);

  if (section === undefined) {
    return params.body;
  }

  return `${params.body.trimEnd()}\n\n${section}\n`;
};
