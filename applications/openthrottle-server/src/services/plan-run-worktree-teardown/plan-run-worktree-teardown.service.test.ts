/**
 * @description Unit tests for plan-run worktree teardown: each guard keeps the worktree with its own
 * outcome, a removal execs the resolved ot-worktree `destroy.sh` with no --force / --delete-branch,
 * `worktree:serve --stop` runs only where the worktree's package.json defines it (never in a foreign
 * repo), a failing removal is reported rather than thrown, and concurrent teardowns share a run.
 */

import { createMock } from '@golevelup/ts-vitest';
import type { LoggerService } from '@openthrottle/nestjs-modules';
import type {
  PlanRun,
  PlanRunsRepository,
  RepositoryCheckout,
  RepositoryCheckoutsRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  createPlanRunsRepositoryMock,
  createRepositoryCheckoutsRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import { asMock } from '@openthrottle/nestjs-testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockExecFile,
  mockReadFileSync,
  mockRealpathSync,
  mockResolveRoot,
  mockResolveScript,
  mockSkillTeardown,
  mockStatSync,
} = vi.hoisted(() => ({
  mockExecFile: vi.fn(),
  mockReadFileSync: vi.fn(),
  mockRealpathSync: vi.fn(),
  mockResolveRoot: vi.fn(),
  mockResolveScript: vi.fn(),
  mockSkillTeardown: vi.fn(),
  mockStatSync: vi.fn(),
}));

vi.mock('node:child_process', () => ({ execFile: mockExecFile }));
vi.mock('@openthrottle/openthrottle-agentic-utils', () => ({
  teardown: mockSkillTeardown,
}));
vi.mock('node:fs', () => ({
  readFileSync: mockReadFileSync,
  realpathSync: mockRealpathSync,
  statSync: mockStatSync,
}));
vi.mock('../ot-worktree-script/ot-worktree-script.utils.ts', () => ({
  resolveOtWorktreeScript: mockResolveScript,
}));
vi.mock('../worktree-root/worktree-root.utils.ts', () => ({
  resolveWorktreeRoot: mockResolveRoot,
}));

import { GitRunnerService } from '../git-runner/git-runner.service.ts';
import { PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME } from './plan-run-worktree-teardown.constants.ts';
import { PlanRunWorktreeTeardownService } from './plan-run-worktree-teardown.service.ts';

const BASE = '/Users/matt/Development/openthrottle/monorepo';
const ROOT = '/Users/matt/.openthrottle/worktrees/acme/monorepo';
const WORKTREE = `${ROOT}/plan-c34e018b`;
const BRANCH = 'openthrottle/plan-c34e018b';
const DESTROY_SCRIPT = `${BASE}/skills/ot-worktree/scripts/destroy.sh`;

interface GitState {
  readonly aheadOfUpstream: string;
  readonly containedInDefault: boolean;
  readonly porcelain: string;
  readonly removeFails: boolean;
  readonly upstream: string | null;
}

const CLEAN_PUSHED: GitState = {
  aheadOfUpstream: '0',
  containedInDefault: false,
  porcelain: '',
  removeFails: false,
  upstream: `origin/${BRANCH}`,
};

type ExecCallback = (
  error: (Error & { code?: number; stderr?: string }) | null,
  result?: { stderr: string; stdout: string },
) => void;

const fail = (callback: ExecCallback, stderr: string): void => {
  callback(Object.assign(new Error(stderr), { code: 1, stderr }));
};

const ok = (callback: ExecCallback, stdout: string): void => {
  callback(null, { stderr: '', stdout });
};

/** @description Answers git, bash (destroy.sh) and pnpm calls from one description of the worktree's state. */
const withGit = (state: GitState): void => {
  mockExecFile.mockImplementation(
    (
      file: string,
      args: readonly string[],
      _options: unknown,
      callback: ExecCallback,
    ) => {
      const joined = args.join(' ');
      if (file === 'bash') {
        if (state.removeFails) {
          fail(callback, 'worktree has uncommitted changes');
          return;
        }
        ok(callback, '');
        return;
      }
      if (file === 'pnpm') {
        ok(callback, '');
        return;
      }
      if (joined.endsWith('status --porcelain')) {
        ok(callback, state.porcelain);
        return;
      }
      if (joined.endsWith('--symbolic-full-name @{u}')) {
        if (state.upstream === null) {
          fail(callback, 'fatal: no upstream configured');
          return;
        }
        ok(callback, `${state.upstream}\n`);
        return;
      }
      if (joined.endsWith('rev-list --count @{u}..HEAD')) {
        ok(callback, `${state.aheadOfUpstream}\n`);
        return;
      }
      if (joined.endsWith('symbolic-ref --short refs/remotes/origin/HEAD')) {
        ok(callback, 'origin/main\n');
        return;
      }
      if (joined.includes('merge-base --is-ancestor')) {
        if (state.containedInDefault) ok(callback, '');
        else fail(callback, '');
        return;
      }
      if (joined.endsWith('rev-parse --abbrev-ref HEAD')) {
        ok(callback, `${BRANCH}\n`);
        return;
      }
      fail(callback, `unexpected command: ${file} ${joined}`);
    },
  );
};

/** @description Paths in `linked` are linked worktrees (`.git` is a file); the base checkout has a `.git` dir. */
const withDisk = (linked: readonly string[]): void => {
  mockStatSync.mockImplementation((path: string) => {
    const owner = path.endsWith('/.git')
      ? path.slice(0, -'/.git'.length)
      : path;
    if (!linked.includes(owner) && owner !== BASE) {
      throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
    }
    const isGitFile = path.endsWith('/.git') && owner !== BASE;
    return {
      isDirectory: () => !isGitFile,
      isFile: () => isGitFile,
    };
  });
};

const checkout = (): RepositoryCheckout => {
  return createMock<RepositoryCheckout>({
    filesystemPath: WORKTREE,
    id: 'checkout-1',
    kind: 'worktree',
    userId: 'user-1',
  });
};

const build = (options: {
  readonly checkouts: readonly RepositoryCheckout[];
  readonly unsettledRuns?: readonly PlanRun[];
}): {
  readonly deleteWorktreeCheckout: ReturnType<typeof vi.fn>;
  readonly service: PlanRunWorktreeTeardownService;
} => {
  const deleteWorktreeCheckout = vi.fn().mockResolvedValue(true);
  const find = vi.fn().mockResolvedValue([...options.checkouts]);

  const planRunsRepository = createPlanRunsRepositoryMock();
  planRunsRepository.findUnsettledRunsByCheckoutIds.mockResolvedValue([
    ...(options.unsettledRuns ?? []),
  ]);

  const service = new PlanRunWorktreeTeardownService(
    createMock<LoggerService>(),
    asMock<RepositoryCheckoutsRepository>({
      ...createRepositoryCheckoutsRepositoryMock(),
      deleteWorktreeCheckout,
      findBy: find,
    }),
    createMock<PlanRunsRepository>(planRunsRepository),
    new GitRunnerService(),
  );
  return { deleteWorktreeCheckout, service };
};

/** @description Every non-git command the service spawned, as `<file> <args>`. */
const commandCalls = (): string[] => {
  return mockExecFile.mock.calls
    .filter((call) => call[0] !== 'git')
    .map((call) => {
      const args: unknown = call[1];
      return `${String(call[0])} ${Array.isArray(args) ? args.join(' ') : ''}`;
    });
};

/** @description The worktree's package.json: monorepo-shaped (defines worktree:serve), or absent (foreign). */
const withPackageJson = (manifest: object | null): void => {
  mockReadFileSync.mockImplementation(() => {
    if (manifest === null) {
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    }
    return JSON.stringify(manifest);
  });
};

const MONOREPO_MANIFEST = {
  scripts: { 'worktree:serve': 'node ./scripts/worktree_serve.ts' },
};

describe('PlanRunWorktreeTeardownService', () => {
  beforeEach(() => {
    mockExecFile.mockReset();
    mockSkillTeardown.mockReset();
    mockRealpathSync.mockReset();
    mockRealpathSync.mockImplementation((path: string) => path);
    mockResolveRoot.mockReset();
    mockResolveRoot.mockReturnValue({
      baseRoot: '/Users/matt/.openthrottle/worktrees',
      resolvedRoot: ROOT,
      source: 'default',
    });
    withDisk([WORKTREE]);
    withPackageJson(MONOREPO_MANIFEST);
    mockResolveScript.mockReset();
    mockResolveScript.mockReturnValue({
      ok: true,
      rung: 'checkout-skills',
      scriptPath: DESTROY_SCRIPT,
    });
  });

  describe('when every guard passes', () => {
    it('stops served processes, removes through destroy.sh and keeps the branch', async () => {
      withGit(CLEAN_PUSHED);
      const { deleteWorktreeCheckout, service } = build({
        checkouts: [checkout()],
      });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result).toEqual({
        branch: BRANCH,
        outcome: PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.REMOVED,
        worktreePath: WORKTREE,
      });
      expect(commandCalls()).toEqual([
        'pnpm run worktree:serve --stop',
        `bash ${DESTROY_SCRIPT} ${WORKTREE}`,
      ]);
      const removeCall = mockExecFile.mock.calls.find(
        (call) => call[0] === 'bash',
      );
      expect(removeCall?.[2]).toMatchObject({ cwd: BASE });
      expect(deleteWorktreeCheckout).toHaveBeenCalledWith(
        'user-1',
        'checkout-1',
      );
    });

    it('treats an orphan with no upstream but contained in origin/main as removable', async () => {
      withGit({ ...CLEAN_PUSHED, containedInDefault: true, upstream: null });
      const { service } = build({ checkouts: [] });

      const result = await service.assess({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.REMOVABLE);
      expect(commandCalls()).toEqual([]);
    });

    it('removes the injected skill layer before destroy.sh runs', async () => {
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });
      let destroyedFirst = false;
      mockSkillTeardown.mockImplementation(() => {
        destroyedFirst = commandCalls().some((call) => {
          return call.startsWith('bash ');
        });
      });

      await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(mockSkillTeardown).toHaveBeenCalledWith(
        expect.objectContaining({ repoPath: WORKTREE }),
      );
      expect(destroyedFirst).toBe(false);
    });

    it('still removes the worktree when the skill teardown throws', async () => {
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });
      mockSkillTeardown.mockImplementation(() => {
        throw new Error('ledger unreadable');
      });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.REMOVED);
    });

    it('never passes --force or --delete-branch', async () => {
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });

      await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(commandCalls().join(' ')).not.toMatch(/--force|--delete-branch/);
    });
  });

  describe('when the worktree belongs to a foreign repo', () => {
    it('removes it through destroy.sh without spawning pnpm at all', async () => {
      withGit(CLEAN_PUSHED);
      withPackageJson(null);
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.REMOVED);
      expect(commandCalls()).toEqual([`bash ${DESTROY_SCRIPT} ${WORKTREE}`]);
    });

    it('skips worktree:serve --stop when package.json lacks the script', async () => {
      withGit(CLEAN_PUSHED);
      withPackageJson({ scripts: { test: 'jest' } });
      const { service } = build({ checkouts: [] });

      await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(commandCalls().some((call) => call.startsWith('pnpm'))).toBe(
        false,
      );
    });

    it('reports FAILED, listing the searched ladder, when no destroy.sh resolves', async () => {
      withGit(CLEAN_PUSHED);
      mockResolveScript.mockReturnValue({
        ok: false,
        searched: [`${BASE}/skills/ot-worktree/scripts/destroy.sh`],
      });
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result).toMatchObject({
        detail: expect.stringContaining(
          'skills/ot-worktree/scripts/destroy.sh',
        ),
        outcome: PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.FAILED,
      });
      expect(commandCalls()).toEqual([]);
    });
  });

  describe('when the path is the base checkout', () => {
    it('keeps it as KEPT_PRIMARY', async () => {
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: BASE,
      });

      expect(result.outcome).toBe(
        PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_PRIMARY,
      );
      expect(commandCalls()).toEqual([]);
    });
  });

  describe('when the path is not a server-provisioned plan-run worktree', () => {
    it('keeps a worktree whose name is not plan-<8 hex>', async () => {
      const handMade = `${ROOT}/loop-plan-0414a40b`;
      withDisk([handMade]);
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: handMade,
      });

      expect(result.outcome).toBe(
        PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_NOT_PLAN_RUN_WORKTREE,
      );
    });

    it('keeps a plan-<8> directory outside the resolved root', async () => {
      const elsewhere = '/tmp/elsewhere/plan-c34e018b';
      withDisk([elsewhere]);
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: elsewhere,
      });

      expect(result.outcome).toBe(
        PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_NOT_PLAN_RUN_WORKTREE,
      );
    });

    it('keeps a path that is not a linked worktree', async () => {
      withDisk([]);
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(
        PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_NOT_PLAN_RUN_WORKTREE,
      );
    });
  });

  describe('when an unsettled run points at the checkout', () => {
    it('keeps it as KEPT_ACTIVE_RUN', async () => {
      withGit(CLEAN_PUSHED);
      const { service } = build({
        checkouts: [checkout()],
        unsettledRuns: [createMock<PlanRun>({ checkoutId: 'checkout-1' })],
      });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(
        PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_ACTIVE_RUN,
      );
      expect(commandCalls()).toEqual([]);
    });
  });

  describe('when the tree is dirty', () => {
    it('keeps it as KEPT_DIRTY', async () => {
      withGit({ ...CLEAN_PUSHED, porcelain: ' M src/index.ts\n' });
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(
        PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_DIRTY,
      );
      expect(mockSkillTeardown).not.toHaveBeenCalled();
    });
  });

  describe('when work is unpushed', () => {
    it('keeps commits ahead of the upstream', async () => {
      withGit({ ...CLEAN_PUSHED, aheadOfUpstream: '2' });
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(
        PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_UNPUSHED,
      );
    });

    it('keeps commits with no upstream that origin/main does not contain', async () => {
      withGit({ ...CLEAN_PUSHED, upstream: null });
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result).toMatchObject({
        detail: expect.stringContaining('no upstream'),
        outcome: PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.KEPT_UNPUSHED,
      });
    });
  });

  describe('when something cannot be evaluated or removed', () => {
    it('reports FAILED when destroy.sh fails, without throwing', async () => {
      withGit({ ...CLEAN_PUSHED, removeFails: true });
      const { deleteWorktreeCheckout, service } = build({
        checkouts: [checkout()],
      });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result).toMatchObject({
        detail: expect.stringContaining('ot-worktree destroy exited 1'),
        outcome: PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.FAILED,
      });
      expect(deleteWorktreeCheckout).not.toHaveBeenCalled();
    });

    it('reports FAILED when the checkout lookup throws', async () => {
      withGit(CLEAN_PUSHED);
      const service = new PlanRunWorktreeTeardownService(
        createMock<LoggerService>(),
        asMock<RepositoryCheckoutsRepository>({
          ...createRepositoryCheckoutsRepositoryMock(),
          findBy: vi.fn().mockRejectedValue(new Error('db down')),
        }),
        createMock<PlanRunsRepository>(createPlanRunsRepositoryMock()),
        new GitRunnerService(),
      );

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result).toMatchObject({
        detail: expect.stringContaining('db down'),
        outcome: PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.FAILED,
      });
      expect(commandCalls()).toEqual([]);
    });

    it('still removes when worktree:serve --stop fails', async () => {
      withGit(CLEAN_PUSHED);
      const base = mockExecFile.getMockImplementation();
      mockExecFile.mockImplementation(
        (
          file: string,
          args: readonly string[],
          options: unknown,
          callback: ExecCallback,
        ) => {
          if (file === 'pnpm' && args.includes('worktree:serve')) {
            fail(callback, 'nothing running');
            return;
          }
          base?.(file, args, options, callback);
        },
      );
      const { service } = build({ checkouts: [] });

      const result = await service.teardown({
        baseCheckoutPath: BASE,
        worktreePath: WORKTREE,
      });

      expect(result.outcome).toBe(PLAN_RUN_WORKTREE_TEARDOWN_OUTCOME.REMOVED);
    });
  });

  describe('when two callers tear down the same worktree at once', () => {
    it('shares one removal', async () => {
      withGit(CLEAN_PUSHED);
      const { service } = build({ checkouts: [] });
      const params = { baseCheckoutPath: BASE, worktreePath: WORKTREE };

      const [first, second] = await Promise.all([
        service.teardown(params),
        service.teardown(params),
      ]);

      expect(first).toBe(second);
      expect(
        commandCalls().filter((call) => call.startsWith('bash')),
      ).toHaveLength(1);
    });
  });
});
