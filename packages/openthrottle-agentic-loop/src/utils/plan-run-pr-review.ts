/**
 * Pure builders for the `### Convention review` block of the OT Loop PR body
 * (docs/workflows/ot-loop-job.md § 13, "What reaches the PR body"): the block itself and its
 * insertion under the body's `## Review focus` heading.
 */

import {
  REVIEW_PR_BLOCK_HEADING,
  REVIEW_PR_CLEAN_LINE,
  REVIEW_PR_DID_NOT_RUN_PREFIX,
  REVIEW_PR_FIX_BEFORE_PR_LABEL,
  REVIEW_PR_FOCUS_HEADING,
  REVIEW_PR_OUT_OF_SCOPE_LABEL,
  REVIEW_PR_STILL_FIRING_LABEL,
  REVIEW_PR_SUGGESTION_LABEL,
} from '../data/review.ts';
import type { ConventionReviewReport, ReviewFinding } from '../types/review.ts';

const REVIEW_FOCUS_LINE = /^##[ \t]+Review focus[ \t]*$/i;
const H2_LINE = /^##[ \t]/;

const oneLine = (text: string): string => {
  return text.replace(/\s+/g, ' ').trim();
};

const findingBullet = (finding: ReviewFinding): string => {
  const isFix = finding.severity === 'fix_before_pr';
  const severity = isFix
    ? REVIEW_PR_FIX_BEFORE_PR_LABEL
    : REVIEW_PR_SUGGESTION_LABEL;
  const rule = finding.rule === null ? '' : ` ([rule](${finding.rule}))`;

  return `- \`${oneLine(finding.location)}\` · ${finding.id} · ${severity} · ${oneLine(finding.message)}${rule}`;
};

/**
 * @description The Markdown `### Convention review` block for a report: suggestions, then
 * **Still firing**, then **Out of scope**, one bullet per finding in the ot-code-review skill's
 * line format; a clean review says so, and a review that did not run says why.
 * @public
 */
export const buildConventionReviewBlock = (
  report: ConventionReviewReport,
): string => {
  if (report.kind !== 'reviewed') {
    return `${REVIEW_PR_BLOCK_HEADING}\n\n${REVIEW_PR_DID_NOT_RUN_PREFIX}${oneLine(report.reason)}`;
  }

  const sections: string[] = [];

  if (report.clean) {
    sections.push(REVIEW_PR_CLEAN_LINE);
  }
  if (report.suggestions.length > 0) {
    sections.push(report.suggestions.map(findingBullet).join('\n'));
  }
  if (report.stillFiring.length > 0) {
    const bullets = report.stillFiring.map(findingBullet).join('\n');
    sections.push(`${REVIEW_PR_STILL_FIRING_LABEL}\n\n${bullets}`);
  }
  if (report.outOfScope.length > 0) {
    const bullets = report.outOfScope
      .map((line) => `- ${oneLine(line)}`)
      .join('\n');
    sections.push(`${REVIEW_PR_OUT_OF_SCOPE_LABEL}\n\n${bullets}`);
  }

  return [REVIEW_PR_BLOCK_HEADING, ...sections].join('\n\n');
};

/**
 * @description Places `block` directly after the existing content of the body's `## Review focus`
 * section (before the next `## ` heading), or appends a new `## Review focus` section holding it.
 * `body` is the host prose only: no markers and no Plan-Id/Task-Id footer.
 * @public
 */
export const insertConventionReviewBlock = (params: {
  readonly block: string;
  readonly body: string;
}): string => {
  const { block } = params;
  const lines = params.body.replace(/\r\n?/g, '\n').split('\n');
  const headingIndex = lines.findIndex((line) => REVIEW_FOCUS_LINE.test(line));

  if (headingIndex === -1) {
    return `${lines.join('\n').trimEnd()}\n\n${REVIEW_PR_FOCUS_HEADING}\n\n${block}\n`;
  }

  const nextOffset = lines
    .slice(headingIndex + 1)
    .findIndex((line) => H2_LINE.test(line));
  const sectionEnd =
    nextOffset === -1 ? lines.length : headingIndex + 1 + nextOffset;
  const section = lines.slice(headingIndex, sectionEnd).join('\n').trimEnd();
  const before = lines.slice(0, headingIndex).join('\n');
  const after = lines.slice(sectionEnd).join('\n').trimEnd();
  const head = before === '' ? '' : `${before}\n`;
  const tail = after === '' ? '' : `\n\n${after}`;

  return `${head}${section}\n\n${block}${tail}\n`;
};

/**
 * @description Applies an optional review report to host prose: `undefined` leaves the body alone.
 * @public
 */
export const withConventionReview = (params: {
  readonly body: string;
  readonly review: ConventionReviewReport | undefined;
}): string => {
  const { body, review } = params;

  if (review === undefined) {
    return body;
  }

  return insertConventionReviewBlock({
    block: buildConventionReviewBlock(review),
    body,
  });
};
