/**
 * @description Runner validation (docs/openthrottle/agentic-pr-checks.md § 2): agent verdict plus
 * the check's diff slice → the check result. The model never picks what reaches GitHub.
 */
import { createHash } from 'node:crypto';

import type { CheckDefinition } from '../types/check.ts';
import type { DiffFile } from '../types/diff.ts';
import type {
  AgentFinding,
  AgentVerdict,
  CheckResult,
  PostedFinding,
} from '../types/verdict.ts';
import { addedLinesOf, visibleLinesOf } from './diff.ts';

/** @description U+2060, inserted into the prompt's diff by the defang step; never echoed back. */
const WORD_JOINER_PATTERN = /⁠/g;

const stripWordJoiners = (text: string): string => {
  return text.replace(WORD_JOINER_PATTERN, '');
};

const rangeOf = (finding: AgentFinding): readonly number[] => {
  const end = finding.endLine ?? finding.line;

  return Array.from({ length: end - finding.line + 1 }, (_, index) => {
    return finding.line + index;
  });
};

const normaliseLines = (lines: readonly string[]): string => {
  return lines.map((line) => line.trim().replace(/\s+/g, ' ')).join('\n');
};

/**
 * @description `sha256(slug, path, normalised flagged lines, message)`. Line numbers are left out,
 * so an unrelated edit above the finding keeps its identity across pushes.
 * @public
 */
export const fingerprintFinding = (input: {
  readonly lines: readonly string[];
  readonly message: string;
  readonly path: string;
  readonly slug: string;
}): string => {
  return createHash('sha256')
    .update(
      [input.slug, input.path, normaliseLines(input.lines), input.message].join(
        '\u0000',
      ),
    )
    .digest('hex');
};

const SEVERITY_RANK = { error: 0, warning: 1 } as const;

const compareFindings = (a: PostedFinding, b: PostedFinding): number => {
  return (
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    a.path.localeCompare(b.path) ||
    a.line - b.line
  );
};

interface Classified {
  readonly demoted: PostedFinding[];
  readonly findings: PostedFinding[];
  invalid: number;
}

const classifyFinding = (
  raw: AgentFinding,
  context: {
    readonly classified: Classified;
    readonly files: ReadonlyMap<string, DiffFile>;
    readonly seen: Set<string>;
    readonly slug: string;
  },
): void => {
  const { classified, files, seen, slug } = context;
  const path = stripWordJoiners(raw.path).trim();
  const file = files.get(path);

  if (file === undefined) {
    classified.invalid += 1;

    return;
  }

  const added = addedLinesOf(file);
  const visible = visibleLinesOf(file);
  const range = rangeOf(raw);
  const onDiff = range.every((line) => added.has(line));
  const current = range.map((line) => visible.get(line) ?? '');
  const message = stripWordJoiners(raw.message).trim();
  const suggestion =
    raw.suggestion === null ? null : stripWordJoiners(raw.suggestion);
  const isNoOp = suggestion !== null && suggestion === current.join('\n');
  const fingerprint = fingerprintFinding({
    lines: current,
    message,
    path,
    slug,
  });

  if (seen.has(fingerprint)) {
    return;
  }
  seen.add(fingerprint);

  const finding: PostedFinding = {
    ...raw,
    fingerprint,
    message,
    path,
    suggestion: !onDiff || isNoOp ? null : suggestion,
  };

  if (onDiff) {
    classified.findings.push(finding);
  } else {
    classified.demoted.push(finding);
  }
};

/**
 * @description Validates every finding against the check's diff slice, caps and fingerprints them,
 * and derives the result. A `fail` whose findings were all dropped (none demoted) is a `pass` with an
 * `invalidFindings` count; a finding that only misses the diff is demoted, not dropped.
 * @public
 */
export const deriveCheckResult = (input: {
  readonly check: CheckDefinition;
  readonly files: readonly DiffFile[];
  readonly headSha: string;
  readonly verdict: AgentVerdict;
}): CheckResult => {
  const { check, headSha, verdict } = input;
  const base = { headSha, slug: check.slug };

  if (verdict.status === 'pass') {
    return {
      ...base,
      invalidFindings: 0,
      kind: 'pass',
      summary: verdict.summary,
    };
  }

  const classified: Classified = { demoted: [], findings: [], invalid: 0 };
  const context = {
    classified,
    files: new Map(input.files.map((file) => [file.path, file])),
    seen: new Set<string>(),
    slug: check.slug,
  };

  for (const finding of verdict.findings) {
    classifyFinding(finding, context);
  }

  if (classified.findings.length === 0 && classified.demoted.length === 0) {
    return {
      ...base,
      invalidFindings: classified.invalid,
      kind: 'pass',
      summary: verdict.summary,
    };
  }

  const sorted = classified.findings.toSorted(compareFindings);
  const demoted = classified.demoted.toSorted(compareFindings);
  const findings = sorted.slice(0, check.maxFindings);
  const keptDemoted = demoted.slice(0, check.maxFindings);

  return {
    ...base,
    demoted: keptDemoted,
    findings,
    invalidFindings: classified.invalid,
    kind: 'fail',
    omitted:
      sorted.length - findings.length + (demoted.length - keptDemoted.length),
    summary: verdict.summary,
  };
};
