import type {
  DiscoveredWorktreeFieldsFragment,
  DiscoveredWorktreeMissingCheckoutFragment,
  DiscoveredWorktreeRemovalFragment,
  DiscoveredWorktreeScannedRootFragment,
  DiscoveredWorktreesScanFragment,
  RepositoryCheckoutFieldsFragment,
  RepositoryCheckoutInspectionFragment,
  WorkspaceRepositoryFieldsFragment,
} from '~/__generated__/graphql';
import {
  MissingWorktreeCheckoutReason,
  WorktreeActivity,
  WorktreeRootSource,
} from '~/__generated__/graphql';

export interface MockCheckoutOverrides {
  agentConfigTrusted?: boolean;
  branch?: string | null;
  displayName?: string;
  filesystemPath?: string;
  foreignSkillInjectionEnabled?: boolean;
  hookCount?: number | null;
  id: string;
  isForeign?: boolean;
  kind?: string;
  managed?: boolean;
  mcpServerCount?: number | null;
  repositoryId?: string;
  updatedAt?: string;
  worktreeSkillOverlayEnabled?: boolean;
}

export interface MockDiscoveredWorktreeOverrides {
  activity?: WorktreeActivity;
  branch?: string | null;
  checkoutId?: string | null;
  name: string;
  path?: string;
  planId?: string | null;
  planRunId?: string | null;
  repositoryId?: string | null;
  runMonitored?: boolean | null;
  safeToRemove?: boolean;
  unregistered?: boolean;
}

export interface MockRepositoryOverrides {
  checkouts?: RepositoryCheckoutFieldsFragment[];
  defaultBranch?: string | null;
  id: string;
  name?: string;
  normalizedRemoteUrl?: string | null;
  updatedAt?: string;
}

const mockInspection = (
  branch: string | null,
  counts: {
    readonly hookCount: number | null;
    readonly mcpServerCount: number | null;
  },
): RepositoryCheckoutInspectionFragment | null => {
  if (!branch) {
    return null;
  }

  return {
    agentConfig: {
      agentsMd: false,
      claudeMd: false,
      cursorRules: false,
      hookCount: counts.hookCount,
      mcpJson: false,
      mcpServerCount: counts.mcpServerCount,
      skillsDir: false,
    },
    git: {
      currentBranch: branch,
      defaultBranch: branch,
      dirty: false,
      isRepo: true,
      linkedWorktrees: [],
      normalizedRemoteUrl: null,
    },
    hookTelemetry: null,
    scannedAt: '2026-07-24T00:00:00.000Z',
    stack: {
      languages: [],
      nxWorkspace: false,
      packageManager: null,
      pnpmWorkspace: false,
      turbo: false,
    },
    warnings: [],
  };
};

/**
 * @description Minimal checkout fixture for the repositories row-model specs.
 * `branch` fills in the inspection's `git.currentBranch`; pass `null` to model a
 * checkout that has never been inspected.
 */
export const mockCheckout = (
  overrides: MockCheckoutOverrides,
): RepositoryCheckoutFieldsFragment => {
  const {
    agentConfigTrusted = false,
    branch = null,
    displayName = overrides.id,
    filesystemPath = `/Users/dev/Development/${overrides.id}`,
    foreignSkillInjectionEnabled = false,
    hookCount = 0,
    id,
    isForeign = true,
    kind = 'primary',
    managed = false,
    mcpServerCount = 0,
    repositoryId = 'repo-1',
    updatedAt = '2026-07-24T00:00:00.000Z',
    worktreeSkillOverlayEnabled = true,
  } = overrides;

  return {
    agentConfigTrusted,
    createdAt: '2026-07-24T00:00:00.000Z',
    displayName,
    filesystemPath,
    foreignSkillInjectionEnabled,
    id,
    inspection: mockInspection(branch, { hookCount, mcpServerCount }),
    isForeign,
    kind,
    managed,
    repositoryId,
    scannedAt: '2026-07-24T00:00:00.000Z',
    updatedAt,
    userId: 'user-1',
    worktreeSkillOverlayEnabled,
  };
};

/** @description Minimal workspace-repository fixture for the row-model specs. */
export const mockRepository = (
  overrides: MockRepositoryOverrides,
): WorkspaceRepositoryFieldsFragment => {
  const {
    checkouts = [],
    defaultBranch = 'main',
    id,
    name = overrides.id,
    normalizedRemoteUrl = `https://github.com/OpenThrottle/${overrides.id}`,
    updatedAt = '2026-07-24T00:00:00.000Z',
  } = overrides;

  return {
    checkouts,
    createdAt: '2026-07-24T00:00:00.000Z',
    defaultBranch,
    id,
    name,
    normalizedRemoteUrl,
    project: null,
    projectId: null,
    updatedAt,
  };
};

/**
 * @description Minimal on-disk worktree fixture for the row-model and table specs.
 * Defaults model the common case: an UNREGISTERED idle worktree belonging to
 * `repo-1`. Pass `checkoutId` to model one OpenThrottle already knows about.
 */
export const mockDiscoveredWorktree = (
  overrides: MockDiscoveredWorktreeOverrides,
): DiscoveredWorktreeFieldsFragment => {
  const {
    activity = WorktreeActivity.Idle,
    branch = `openthrottle/${overrides.name}`,
    checkoutId = null,
    name,
    path = `/Users/dev/Development/openthrottle-worktrees/${overrides.name}`,
    planId = null,
    planRunId = null,
    repositoryId = 'repo-1',
    runMonitored = null,
    safeToRemove = false,
    unregistered = checkoutId == null,
  } = overrides;

  return {
    activity,
    branch,
    checkoutId,
    name,
    path,
    planId,
    planRunId,
    repositoryId,
    runMonitored,
    safeToRemove,
    unregistered,
  };
};

/**
 * @description A registered worktree checkout the scan reported missing. Defaults model the
 * common case: `worktree-1` of `repo-1`, its folder gone entirely.
 */
export const mockMissingCheckout = (
  overrides: Partial<DiscoveredWorktreeMissingCheckoutFragment> = {},
): DiscoveredWorktreeMissingCheckoutFragment => {
  return {
    checkoutId: 'worktree-1',
    lastRemoval: null,
    path: '/Users/dev/.openthrottle/worktrees/monorepo/wt-gone',
    reason: MissingWorktreeCheckoutReason.PathGone,
    repositoryId: 'repo-1',
    ...overrides,
  };
};

/**
 * @description One scanned root: a repository's `<root>/<org>/<repo>` folder under
 * the default configured root, existing and empty.
 */
export const mockScannedRoot = (
  overrides: Partial<DiscoveredWorktreeScannedRootFragment> = {},
): DiscoveredWorktreeScannedRootFragment => {
  return {
    baseRoot: '/Users/dev/.openthrottle/worktrees',
    exists: true,
    path: '/Users/dev/.openthrottle/worktrees/acme/monorepo',
    source: WorktreeRootSource.Default,
    worktreeCount: 0,
    ...overrides,
  };
};

/**
 * @description Minimal worktree-scan payload fixture. Defaults model a clean scan of
 * one repository under the default root with nothing found; pass `scannedRoots: []`
 * to model the "no root to scan" state and `problems` to model a partial scan.
 */
export const mockDiscoveredWorktrees = (
  overrides: Partial<DiscoveredWorktreesScanFragment> = {},
): DiscoveredWorktreesScanFragment => {
  return {
    droppedCount: 0,
    missingCheckouts: [],
    problems: [],
    scannedAt: '2026-08-24T00:00:00.000Z',
    scannedRoots: [mockScannedRoot()],
    worktrees: [],
    ...overrides,
  };
};

/**
 * @description A removal ot-worktree reported for the missing worktree: removed by an agent
 * session, record kept because a plan run still pointed at it.
 */
export const mockWorktreeRemoval = (
  overrides: Partial<DiscoveredWorktreeRemovalFragment> = {},
): DiscoveredWorktreeRemovalFragment => {
  return {
    agentSession: 'session-1',
    createdAt: '2026-11-15T17:00:05.000Z',
    id: 'removal-1',
    outcome: 'skipped-active-run',
    parentCommand: 'pnpm worktree:remove wt-gone',
    removedAt: '2026-11-15T17:00:00.000Z',
    result: 'removed',
    ...overrides,
  };
};
