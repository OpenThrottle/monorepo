/**
 * @description The two verdict layers (docs/openthrottle/agentic-pr-checks.md § 2): what the agent
 * emits, and what the runner derives from it plus the diff. Only the second touches GitHub.
 */

/** @public */
export type FindingSeverity = 'error' | 'warning';

/** @public */
export interface AgentFinding {
  /** Inclusive; `null` for a single line. */
  readonly endLine: number | null;
  /** 1-based, in the PR head version of `path`. */
  readonly line: number;
  readonly message: string;
  readonly path: string;
  readonly severity: FindingSeverity;
  /** Full replacement text for `line..endLine`, or `null`. */
  readonly suggestion: string | null;
}

/** @public */
export interface AgentVerdictPass {
  readonly findings: readonly [];
  readonly status: 'pass';
  readonly summary: string;
}

/** @public */
export interface AgentVerdictFail {
  readonly findings: readonly AgentFinding[];
  readonly status: 'fail';
  readonly summary: string;
}

/** @public */
export type AgentVerdict = AgentVerdictFail | AgentVerdictPass;

/** @public */
export interface PostedFinding extends AgentFinding {
  readonly fingerprint: string;
}

/** @public */
export interface CheckResultBase {
  readonly headSha: string;
  /** Findings dropped in validation steps 1–3: a prompt-quality signal, not a PR problem. */
  readonly invalidFindings: number;
  readonly slug: string;
}

/** @public */
export interface CheckResultPass extends CheckResultBase {
  readonly kind: 'pass';
  readonly summary: string;
}

/** @public */
export interface CheckResultFail extends CheckResultBase {
  /** Real findings that miss the diff: shown in the summary only. */
  readonly demoted: readonly PostedFinding[];
  /** Annotated and commented. */
  readonly findings: readonly PostedFinding[];
  readonly kind: 'fail';
  /** Findings beyond `maxFindings`, not shown. */
  readonly omitted: number;
  readonly summary: string;
}

/** @public */
export type CheckSkipReason =
  'check-edited-in-pr' | 'diff-too-large' | 'draft' | 'no-matching-files';

/** @public */
export interface CheckResultSkipped extends CheckResultBase {
  readonly kind: 'skipped';
  readonly reason: CheckSkipReason;
}

/** @public */
export type CheckErrorReason =
  | 'config-error'
  | 'driver-failed'
  | 'invalid-verdict'
  | 'no-verdict'
  | 'timeout';

/** @public */
export interface CheckResultError extends CheckResultBase {
  readonly detail: string;
  readonly kind: 'error';
  readonly reason: CheckErrorReason;
}

/** @public */
export type CheckResult =
  CheckResultError | CheckResultFail | CheckResultPass | CheckResultSkipped;
