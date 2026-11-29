/** @description Matches the discovery cap: a page never shows more rows than this to prune at once. */
export const MAX_PRUNE_CHECKOUT_IDS = 200;
/**
 * @description Per-checkout outcomes of a worktree checkout prune. Every requested id gets exactly
 * one, so a partial prune is reported rather than thrown.
 */

/**
 * @description - `PRUNED` — the row was deleted.
 * - `SKIPPED_LIVE` — the path is a live linked worktree right now; the row is not stale.
 * - `SKIPPED_ACTIVE_RUN` — an unsettled (QUEUED / IN_PROGRESS) plan run still points at the row.
 * - `SKIPPED_PRIMARY` — the row is a primary checkout, which prune never touches.
 * - `NOT_FOUND` — no checkout with that id is owned by the caller (or it was deleted concurrently).
 */
export const PRUNE_WORKTREE_CHECKOUT_OUTCOME = {
  NOT_FOUND: 'not-found',
  PRUNED: 'pruned',
  SKIPPED_ACTIVE_RUN: 'skipped-active-run',
  SKIPPED_LIVE: 'skipped-live',
  SKIPPED_PRIMARY: 'skipped-primary',
} as const;

export type PruneWorktreeCheckoutOutcomeKey =
  keyof typeof PRUNE_WORKTREE_CHECKOUT_OUTCOME;
export type PruneWorktreeCheckoutOutcomeValue =
  (typeof PRUNE_WORKTREE_CHECKOUT_OUTCOME)[PruneWorktreeCheckoutOutcomeKey];

/** @description Cap on a short audit value (result, probe, branch, agent session). */
export const MAX_REMOVAL_AUDIT_SHORT_LENGTH = 256;

/** @description Cap on a command-line audit value (parent, ancestry). The client already caps near this. */
export const MAX_REMOVAL_AUDIT_COMMAND_LENGTH = 2000;
