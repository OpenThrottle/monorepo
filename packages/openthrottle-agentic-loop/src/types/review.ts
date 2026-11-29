/**
 * Types for the convention review (docs/workflows/ot-loop-job.md § 13): the result file, one pass's
 * result, the injected reviewer and the report the PR body is built from.
 */

import type { LoopOutcome } from './loop.ts';

/** @public */
export interface ReviewFinding {
  readonly id: string;
  readonly location: string;
  readonly message: string;
  readonly rule: string | null;
  readonly severity: 'fix_before_pr' | 'suggestion';
}

/** @public */
export interface ReviewResult {
  readonly findings: readonly ReviewFinding[];
  readonly outOfScope: readonly string[];
  readonly reason: string;
  readonly status: 'failed' | 'reviewed';
}

/** @public */
export type ReviewResultRead =
  | { readonly kind: 'malformed'; readonly error: string }
  | { readonly kind: 'missing' }
  | { readonly kind: 'ok'; readonly result: ReviewResult };

/**
 * @description What one review pass produced: a result-file read, or an abnormal end.
 * @public
 */
export type ReviewPassResult =
  | ReviewResultRead
  | { readonly kind: 'aborted' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'usage_limited' };

/** @public */
export interface ReviewPassInput {
  readonly mergeBase: string;
  readonly model: string | undefined;
  readonly pass: 1 | 2;
  readonly signal: AbortSignal;
  readonly skillPath: string;
}

/** @public */
export interface ConventionReviewer {
  review(input: ReviewPassInput): Promise<ReviewPassResult>;
}

/**
 * @description What the PR body needs from the review. `clean` means no suggestion and nothing
 * still firing; `outOfScope` lines are a record, not a defect of this change.
 * @public
 */
export type ConventionReviewReport =
  | { readonly kind: 'failed'; readonly reason: string }
  | {
      readonly clean: boolean;
      readonly kind: 'reviewed';
      readonly outOfScope: readonly string[];
      readonly stillFiring: readonly ReviewFinding[];
      readonly suggestions: readonly ReviewFinding[];
    }
  | { readonly kind: 'skipped'; readonly reason: string };

/**
 * @description What `runConventionReview` hands back: the loop outcome to close with (`unchanged` keeps the caller's), or the signal
 * that the re-run final validation went red (its BLOCKED task is the caller's to create).
 * @public
 */
export type ConventionReviewRunResult =
  | {
      readonly kind: 'final_validation_red';
      readonly report: ConventionReviewReport;
    }
  | {
      readonly kind: 'loop';
      readonly outcome: LoopOutcome;
      readonly report: ConventionReviewReport;
    }
  | { readonly kind: 'unchanged'; readonly report: ConventionReviewReport };
