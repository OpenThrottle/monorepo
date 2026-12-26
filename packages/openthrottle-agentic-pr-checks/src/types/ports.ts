/**
 * @description The runner's injected side effects: GitHub reads, check reporting, review posting,
 * the head checkout and the agent. `runPrChecks` itself does no I/O.
 */
import type { CheckSourceFile } from './check.ts';

/** @public */
export type CheckConclusion = 'failure' | 'neutral' | 'skipped' | 'success';

/** @public */
export interface PullRequestInfo {
  readonly baseSha: string;
  readonly draft: boolean;
  readonly headSha: string;
  readonly labels: readonly string[];
  readonly number: number;
  readonly state: 'closed' | 'open';
}

/** @public */
export interface CheckAnnotation {
  readonly endLine: number;
  readonly level: 'failure' | 'warning';
  readonly message: string;
  readonly path: string;
  readonly startLine: number;
  readonly title: string;
}

/** @public */
export interface CheckReportOutput {
  readonly annotations: readonly CheckAnnotation[];
  readonly summary: string;
  readonly title: string;
}

/** @public */
export interface CheckReportHandle {
  readonly id: string;
  readonly name: string;
  /** Link to the posted row, for the review body; `null` when the surface has none. */
  readonly url: string | null;
}

/**
 * @description Where a check's row goes. Check runs carry annotations; commit statuses (all a token
 * that is not a GitHub App's can write) do not, so that reporter sets `annotates: false` and the
 * runner posts every finding as a review comment instead.
 * @public
 */
export interface CheckReporter {
  readonly annotates: boolean;
  readonly complete: (input: {
    readonly conclusion: CheckConclusion;
    readonly handle: CheckReportHandle;
    readonly headSha: string;
    readonly output: CheckReportOutput;
  }) => Promise<void>;
  readonly start: (input: {
    readonly headSha: string;
    readonly name: string;
    readonly title: string;
  }) => Promise<CheckReportHandle>;
}

/** @public */
export interface ReviewCommentDraft {
  readonly body: string;
  readonly line: number;
  readonly path: string;
  /** First line of a multi-line comment, or `null` for one line. */
  readonly startLine: number | null;
}

/** @public */
export interface ExistingReviewComment {
  readonly body: string;
  /** GitHub reports no current line for a comment whose lines a later push changed. */
  readonly isOutdated: boolean;
}

/** @public */
export interface PrChecksGitHub {
  readonly createReview: (input: {
    readonly body: string;
    readonly comments: readonly ReviewCommentDraft[];
    readonly commitId: string;
  }) => Promise<void>;
  readonly getDiff: () => Promise<string>;
  readonly getPullRequest: () => Promise<PullRequestInfo>;
  /** Every file directly inside the given folders at `ref`; a missing folder is no files. */
  readonly listCheckFiles: (input: {
    readonly directories: readonly string[];
    readonly ref: string;
  }) => Promise<readonly CheckSourceFile[]>;
  readonly listReviewComments: () => Promise<readonly ExistingReviewComment[]>;
}

/** @public */
export interface HeadCheckout {
  readonly dispose: () => Promise<void>;
  readonly path: string;
}

/** @public */
export interface CheckoutPort {
  /** A disposable checkout at `sha`: fetched, never installed or built. */
  readonly prepare: (sha: string) => Promise<HeadCheckout>;
}

/** @public */
export type CheckAgentResult =
  | { readonly detail: string; readonly kind: 'failed' }
  | { readonly kind: 'ok'; readonly output: string }
  | { readonly kind: 'timeout' };

/**
 * @description One headless agent run with the read-only tool policy. Implementations must not
 * throw for a failed run; a throw is treated as `failed`.
 * @public
 */
export interface CheckAgent {
  readonly run: (input: {
    readonly cwd: string;
    readonly model: string | undefined;
    readonly prompt: string;
    readonly signal: AbortSignal | undefined;
    readonly timeoutMs: number;
  }) => Promise<CheckAgentResult>;
}

/** @public */
export interface PrChecksLogger {
  readonly info: (message: string) => void;
  readonly warn: (message: string) => void;
}

/** @public */
export interface PrChecksDeps {
  readonly agent: CheckAgent;
  readonly checkout: CheckoutPort;
  readonly github: PrChecksGitHub;
  readonly logger: PrChecksLogger;
  readonly reporter: CheckReporter;
}
