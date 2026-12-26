/**
 * @description Check result → what GitHub shows (docs/openthrottle/agentic-pr-checks.md § 2,
 * Mapping to a GitHub check run): the conclusion, the run's output, and the review comments.
 */
import { ERROR_REASON_COPY, SKIP_REASON_COPY } from '../data/copy.ts';
import {
  CHECK_RUN_NAME_PREFIX,
  FINGERPRINT_MARKER_PREFIX,
} from '../data/limits.ts';
import type { CheckModesValue } from '../types/check.ts';
import { CHECK_MODES } from '../types/check.ts';
import type {
  CheckAnnotation,
  CheckConclusion,
  CheckReportOutput,
  ExistingReviewComment,
  ReviewCommentDraft,
} from '../types/ports.ts';
import type { CheckResult, PostedFinding } from '../types/verdict.ts';

/** @public */
export const checkRunName = (slug: string): string => {
  return `${CHECK_RUN_NAME_PREFIX}${slug}`;
};

/**
 * @description An advisory check never turns a PR red; a blocking one fails on an `error`
 * finding and fails closed on a run error. Warnings never block.
 * @public
 */
export const conclusionFor = (
  result: CheckResult,
  mode: CheckModesValue,
): CheckConclusion => {
  const isBlocking = mode === CHECK_MODES.blocking;

  if (result.kind === 'pass') {
    return 'success';
  }

  if (result.kind === 'skipped') {
    return 'skipped';
  }

  if (result.kind === 'error') {
    return isBlocking ? 'failure' : 'neutral';
  }

  const hasError = [...result.findings, ...result.demoted].some((finding) => {
    return finding.severity === 'error';
  });

  return isBlocking && hasError ? 'failure' : 'neutral';
};

/**
 * @description Breaks `@name` so agent text quoting untrusted code never pings anyone.
 * @public
 */
export const neutralizeMentions = (text: string): string => {
  return text.replace(/@(?=[\w-])/g, '@⁠');
};

const locationOf = (finding: PostedFinding): string => {
  const isRange = finding.endLine !== null && finding.endLine !== finding.line;
  const end = isRange ? `-${finding.endLine}` : '';

  return `${finding.path}:${finding.line}${end}`;
};

const findingBullet = (finding: PostedFinding): string => {
  return `- \`${locationOf(finding)}\` (${finding.severity}): ${neutralizeMentions(finding.message)}`;
};

const describeResult = (result: CheckResult): readonly string[] => {
  if (result.kind === 'pass') {
    return [`**Passed.** ${neutralizeMentions(result.summary)}`];
  }

  if (result.kind === 'skipped') {
    return [`**Skipped.** ${SKIP_REASON_COPY[result.reason]}`];
  }

  if (result.kind === 'error') {
    return [
      `**Error.** ${ERROR_REASON_COPY[result.reason]}`,
      `\`\`\`text\n${result.detail}\n\`\`\``,
    ];
  }

  const lines = [
    `**${result.findings.length + result.demoted.length} finding(s).** ${neutralizeMentions(result.summary)}`,
  ];

  if (result.findings.length > 0) {
    lines.push(
      `### On the diff\n${result.findings.map(findingBullet).join('\n')}`,
    );
  }

  if (result.demoted.length > 0) {
    lines.push(
      `### Outside the diff\nThese sit on lines this PR did not add, so they are not annotated.\n${result.demoted.map(findingBullet).join('\n')}`,
    );
  }

  if (result.omitted > 0) {
    lines.push(`${result.omitted} more not shown.`);
  }

  return lines;
};

const annotationOf = (
  finding: PostedFinding,
  title: string,
): CheckAnnotation => {
  return {
    endLine: finding.endLine ?? finding.line,
    level: finding.severity === 'error' ? 'failure' : 'warning',
    message: finding.message,
    path: finding.path,
    startLine: finding.line,
    title,
  };
};

/**
 * @description The check row's title, Markdown summary and annotations.
 * @public
 */
export const buildCheckReportOutput = (input: {
  readonly description: string;
  readonly mode: CheckModesValue;
  readonly notes: readonly string[];
  readonly result: CheckResult;
  readonly title: string;
}): CheckReportOutput => {
  const { result } = input;
  const footer = [
    `Mode: \`${input.mode}\`.`,
    result.invalidFindings > 0
      ? `${result.invalidFindings} finding(s) named a file outside this check's diff and were dropped.`
      : '',
  ].filter((line) => line !== '');
  const sections = [
    `> ${input.description}`,
    ...describeResult(result),
    ...input.notes.map((note) => `> [!NOTE]\n> ${note}`),
    footer.join(' '),
  ];

  const annotated = result.kind === 'fail' ? result.findings : [];
  const annotations = annotated.map((finding) => {
    return annotationOf(finding, input.title);
  });

  return {
    annotations,
    summary: sections.join('\n\n'),
    title: input.title,
  };
};

const fenceFor = (text: string): string => {
  const longest = Math.max(
    0,
    ...Array.from(text.matchAll(/`+/g), (match) => match[0].length),
  );

  return '`'.repeat(Math.max(3, longest + 1));
};

/** @public */
export const fingerprintMarker = (fingerprint: string): string => {
  return `${FINGERPRINT_MARKER_PREFIX}${fingerprint} -->`;
};

const commentBody = (finding: PostedFinding): string => {
  const parts = [
    `**${finding.severity}:** ${neutralizeMentions(finding.message)}`,
  ];

  if (finding.suggestion !== null) {
    const fence = fenceFor(finding.suggestion);

    parts.push(`${fence}suggestion\n${finding.suggestion}\n${fence}`);
  }

  parts.push(fingerprintMarker(finding.fingerprint));

  return parts.join('\n\n');
};

/**
 * @description The fingerprints that already have a current (not outdated) comment on the PR.
 * @public
 */
export const openFingerprints = (
  comments: readonly ExistingReviewComment[],
): ReadonlySet<string> => {
  const found = new Set<string>();

  for (const comment of comments) {
    if (comment.isOutdated) {
      continue;
    }

    const start = comment.body.indexOf(FINGERPRINT_MARKER_PREFIX);

    if (start === -1) {
      continue;
    }

    const from = start + FINGERPRINT_MARKER_PREFIX.length;
    const end = comment.body.indexOf(' -->', from);

    if (end !== -1) {
      found.add(comment.body.slice(from, end));
    }
  }

  return found;
};

/**
 * @description The review comments for a result: findings with a suggestion (the only surface with
 * a Commit suggestion button), or every finding when the reporter cannot annotate. A fingerprint that
 * already has a current comment is not posted again.
 * @public
 */
export const buildReviewComments = (input: {
  readonly existing: ReadonlySet<string>;
  readonly includeAll: boolean;
  readonly result: CheckResult;
}): readonly ReviewCommentDraft[] => {
  if (input.result.kind !== 'fail') {
    return [];
  }

  return input.result.findings
    .filter((finding) => input.includeAll || finding.suggestion !== null)
    .filter((finding) => !input.existing.has(finding.fingerprint))
    .map((finding) => {
      const isMultiLine =
        finding.endLine !== null && finding.endLine !== finding.line;

      return {
        body: commentBody(finding),
        line: finding.endLine ?? finding.line,
        path: finding.path,
        startLine: isMultiLine ? finding.line : null,
      };
    });
};

/** @public */
export const buildReviewBody = (input: {
  readonly name: string;
  readonly slug: string;
  readonly url: string | null;
}): string => {
  const label = `\`${checkRunName(input.slug)}\``;
  const link = input.url === null ? label : `[${label}](${input.url})`;

  return `**${input.name}** (${link}). Findings from an agentic check: commit a suggestion, or resolve the thread if it is wrong.`;
};
