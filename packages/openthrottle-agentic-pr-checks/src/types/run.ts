/**
 * @description What one runner invocation did, printed as JSON and recorded on the job run.
 */
import type { CheckConfigError } from './check.ts';
import type { CheckConclusion } from './ports.ts';
import type { CheckResult } from './verdict.ts';

/** @public */
export interface CheckRunRecord {
  readonly conclusion: CheckConclusion | null;
  readonly mode: string;
  /** A GitHub write that failed; the result itself is still recorded. */
  readonly postError: string | null;
  /** Review comments posted for this check on this run. */
  readonly postedComments: number;
  readonly result: CheckResult;
}

/** @public */
export type PrChecksRunReport =
  | {
      readonly baseSha: string;
      readonly checks: readonly CheckRunRecord[];
      readonly configErrors: readonly CheckConfigError[];
      readonly headSha: string;
      readonly kind: 'ran';
      readonly pullRequest: number;
    }
  | {
      readonly headSha: string;
      readonly kind: 'not-run';
      readonly pullRequest: number;
      readonly reason: 'closed' | 'draft' | 'not-opted-in';
    };
