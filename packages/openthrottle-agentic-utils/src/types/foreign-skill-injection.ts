/**
 * @description Types + constants for server-scoped, non-mutating injection of
 * OpenThrottle curated skills into a foreign repo. See
 * docs/monorepo/foreign-workspace-skill-injection.md for the full design.
 */

/**
 * @description On-disk realization of an injected skill. `symlink` on host runs (cheap,
 * self-evidently OT-owned); `copy` under the container path-mapping bridge,
 * where a symlink target on the OT mount would not resolve inside the
 * workspace mount namespace.
 *
 * @public
 */
export const FOREIGN_SKILL_INJECTION_MODE = {
  copy: 'copy',
  symlink: 'symlink',
} as const;

export type ForeignSkillInjectionModeKey =
  keyof typeof FOREIGN_SKILL_INJECTION_MODE;
/** @public */
export type ForeignSkillInjectionModeValue =
  (typeof FOREIGN_SKILL_INJECTION_MODE)[ForeignSkillInjectionModeKey];

/**
 * @description The two in-repo directories whose union reaches all five agent CLIs
 * (`.agents/skills` → claude/codex/opencode/cursor; `.claude/skills` →
 * claude/cursor/grok). Repo-relative, POSIX.
 *
 * @public
 */
export const FOREIGN_SKILL_TARGET_DIRS = [
  '.agents/skills',
  '.claude/skills',
] as const;

/**
 * @description Env var overriding where per-repo ledgers are stored. Defaults to
 * `~/.openthrottle/foreign-skill-ledgers`.
 *
 * @public
 */
export const FOREIGN_SKILL_LEDGER_DIR_ENV = `OPENTHROTTLE_FOREIGN_SKILL_LEDGER_DIR`;

/**
 * @description Markers bracketing our managed block inside the repo-local
 * `.git/info/exclude` (never the tracked `.gitignore`).
 *
 * @public
 */
export const GIT_EXCLUDE_BEGIN_MARKER = `# BEGIN OpenThrottle foreign-skill-injection (managed — do not edit)`;

/** @public */
export const GIT_EXCLUDE_END_MARKER = `# END OpenThrottle foreign-skill-injection (managed)`;

/**
 * @description Features that write a managed block into a foreign repo's `.git/info/exclude`. Each owns exactly
 * one marker-bracketed block and never touches another's — more than one OT feature writes into the
 * same repo, and every write replaces that owner's block wholesale, so a shared marker would mean
 * the last writer silently deleted the other's block.
 *
 * The value is rendered into the marker text, so **changing one orphans the blocks already on
 * disk**. `foreign-skill-injection` in particular must keep its exact spelling: it reproduces the
 * markers shipped before blocks became per-owner.
 *
 * @public
 */
export const GIT_EXCLUDE_OWNER = {
  FOREIGN_SKILL_INJECTION: 'foreign-skill-injection',
  WORKSPACE_EDITORS: 'workspace-editors',
  WORKTREE_SKILL_OVERLAY: 'worktree-skill-overlay',
} as const;

export type GitExcludeOwnerKey = keyof typeof GIT_EXCLUDE_OWNER;
/** @public */
export type GitExcludeOwnerValue =
  (typeof GIT_EXCLUDE_OWNER)[GitExcludeOwnerKey];

/**
 * @description Independent skill layers OT materializes into one foreign repo. Each keeps its own ledger and its
 * own `.git/info/exclude` block, so applying or tearing down one never touches the other:
 *
 * - `curated` — the full curated set, opt-in per checkout (`foreign_skill_injection_enabled`).
 * - `worktree-overlay` — just `ot-worktree`, default on per checkout
 *   (`worktree_skill_overlay_enabled`), so OT can provision plan-run worktrees in any repo.
 *
 * The value is part of the overlay's ledger filename; `curated` keeps the original unsuffixed name.
 *
 * @public
 */
export const FOREIGN_SKILL_MATERIALIZATION_LAYER = {
  CURATED: 'curated',
  WORKTREE_OVERLAY: 'worktree-overlay',
} as const;

export type ForeignSkillMaterializationLayerKey =
  keyof typeof FOREIGN_SKILL_MATERIALIZATION_LAYER;
/** @public */
export type ForeignSkillMaterializationLayerValue =
  (typeof FOREIGN_SKILL_MATERIALIZATION_LAYER)[ForeignSkillMaterializationLayerKey];

/**
 * @description One injected path recorded in a repo's ledger — the authoritative record for
 * teardown and the crash-recovery reaper.
 *
 * @public
 */
export interface ForeignSkillLedgerEntry {
  /**
   * For `copy` mode: sha256 of the copied `SKILL.md`, so the reaper can confirm
   * the directory is still our copy (and not user content) before removing it.
   * `undefined` for `symlink` mode (a symlink pointing at `sourcePath` is the
   * ownership proof there).
   */
  readonly fingerprint: string | undefined;
  /** Repo-relative POSIX path of the created entry, e.g. `.agents/skills/ot-plans`. */
  readonly injectedRelativePath: string;
  readonly mode: ForeignSkillInjectionModeValue;
  readonly name: string;
  /** Absolute path to the OT/personal source the entry was made from. */
  readonly sourcePath: string;
}

/**
 * @description Per-repo ledger: the exact set of paths OT injected into a foreign repo, plus
 * any directories OT created to hold them (for empty-dir cleanup on teardown).
 *
 * @public
 */
export interface ForeignSkillLedger {
  /** Repo-relative POSIX dirs OT created (deepest-last), removed if empty on teardown. */
  readonly createdDirs: readonly string[];
  readonly entries: readonly ForeignSkillLedgerEntry[];
  /** Host-truthful absolute path to the target repo root. */
  readonly repoPath: string;
  readonly updatedAt: string;
}
