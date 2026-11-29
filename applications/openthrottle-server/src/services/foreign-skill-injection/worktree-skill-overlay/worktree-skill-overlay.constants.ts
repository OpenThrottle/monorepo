/** @description The one skill the worktree overlay materializes. */
export const WORKTREE_SKILL_OVERLAY_SKILL_NAME = 'ot-worktree';

/** @description What {@link WorktreeSkillOverlayService.ensureForBaseCheckout} did. */
export const WORKTREE_SKILL_OVERLAY_STATUS = {
  APPLIED: 'applied',
  FAILED: 'failed',
  NOT_FOREIGN: 'not-foreign',
  OPTED_OUT: 'opted-out',
} as const;

export type WorktreeSkillOverlayStatusKey =
  keyof typeof WORKTREE_SKILL_OVERLAY_STATUS;
export type WorktreeSkillOverlayStatusValue =
  (typeof WORKTREE_SKILL_OVERLAY_STATUS)[WorktreeSkillOverlayStatusKey];
