/**
 * @description Unit tests for on-disk worktree discovery: both sources feed the union, a path in
 * both appears once, a symlinked root dedupes against the direct path, a real clone sitting in the
 * root is excluded, git failures degrade to classified problems plus a partial result, and the hard
 * cap reports what it dropped instead of truncating silently.
 *
 * The classification assertions matter as much as the failure ones: the states that are merely the
 * healthy default — above all a repository with no worktrees yet — must produce NOTHING, and each
 * remaining kind must be reported exactly once rather than once per failed probe.
 */

import { homedir } from 'node:os';
import { join } from 'node:path';

import { createMock } from '@golevelup/ts-vitest';
import type { LoggerService } from '@openthrottle/nestjs-modules';
import type {
  RepositoryCheckout,
  RepositoryCheckoutsRepository,
  UserWorkspaceSettingsRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  createRepositoryCheckoutsRepositoryMock,
  createUserWorkspaceSettingsRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import { asMock } from '@openthrottle/nestjs-testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockExecFile,
  mockReaddirSync,
  mockReadFileSync,
  mockRealpathSync,
  mockStatSync,
} = vi.hoisted(() => ({
  mockExecFile: vi.fn(),
  mockReadFileSync: vi.fn(),
  mockReaddirSync: vi.fn(),
  mockRealpathSync: vi.fn(),
  mockStatSync: vi.fn(),
}));

vi.mock('node:child_process', () => ({ execFile: mockExecFile }));
vi.mock('node:fs', () => ({
  readFileSync: mockReadFileSync,
  readdirSync: mockReaddirSync,
  realpathSync: mockRealpathSync,
  statSync: mockStatSync,
}));

import { GitRunnerService } from '../git-runner/git-runner.service.ts';
import { MAX_DISCOVERED_WORKTREES } from './worktree-discovery.constants.ts';
import {
  MISSING_CHECKOUT_REASON,
  WORKTREE_DISCOVERY_PROBLEM,
  WORKTREE_DISCOVERY_SOURCE,
} from './worktree-discovery.constants.ts';
import { WorktreeDiscoveryService } from './worktree-discovery.service.ts';

const PRIMARY = '/Users/matt/Development/openthrottle';
/** @description The default rung of the shared ladder for PRIMARY: `$HOME/worktrees/<repo>`. */
const ROOT = join(homedir(), '.openthrottle', 'worktrees', 'openthrottle');
const USER = 'user-1';

/** @description Only the fields discovery reads; keeps the mock clear of the `repository` relation. */
type CheckoutOverrides = Partial<
  Pick<RepositoryCheckout, 'filesystemPath' | 'id' | 'kind' | 'repositoryId'>
>;

const checkout = (overrides: CheckoutOverrides = {}): RepositoryCheckout => {
  return createMock<RepositoryCheckout>({
    filesystemPath: PRIMARY,
    id: 'checkout-primary',
    kind: 'primary',
    repositoryId: 'repo-1',
    userId: USER,
    ...overrides,
  });
};

/** @description Git responses keyed by the first meaningful arg after `-C <cwd>`. */
interface GitScript {
  readonly branch?: string;
  readonly commonDir?: string;
  readonly fail?: ReadonlySet<string>;
  /** Checkout paths that are registered folders but not git repositories. */
  readonly notGitRepos?: readonly string[];
  /** `git remote get-url origin` output; empty (the default) means the checkout has no origin. */
  readonly remote?: string;
  readonly revList?: string;
  readonly status?: string;
  readonly worktreeList?: string;
}

const scriptGit = (script: GitScript): void => {
  mockExecFile.mockImplementation(
    (
      _file: string,
      args: readonly string[],
      _options: unknown,
      callback: (
        error: Error | null,
        result?: { stderr: string; stdout: string },
      ) => void,
    ) => {
      // args are ['-C', cwd, ...probe]
      const cwd = args[1] ?? '';
      const probe = args.slice(2);
      const key = (probe[0] === 'worktree' ? 'worktree' : probe[0]) ?? '';

      if (script.notGitRepos?.includes(cwd) === true) {
        callback(
          new Error(
            `Command failed: git ${probe.join(' ')}\nfatal: not a git repository (or any of the parent directories): .git\n`,
          ),
        );
        return;
      }

      if (script.fail?.has(key) === true) {
        callback(new Error(`git ${key} exploded`));
        return;
      }

      const stdout = (() => {
        switch (key) {
          case 'branch':
            return script.branch ?? 'openthrottle/wt-a\n';
          case 'remote':
            return script.remote ?? '';
          case 'rev-list':
            return script.revList ?? '0\n';
          case 'rev-parse':
            return script.commonDir ?? `${PRIMARY}/.git\n`;
          case 'status':
            return script.status ?? '';
          case 'worktree':
            return script.worktreeList ?? `worktree ${PRIMARY}\n`;
          default:
            return '';
        }
      })();

      callback(null, { stderr: '', stdout });
    },
  );
};

/** @description Every path is its own realpath unless the test maps it elsewhere. */
const withSymlinks = (map: Readonly<Record<string, string>> = {}): void => {
  mockRealpathSync.mockImplementation((value: string) => map[value] ?? value);
};

/** @description An fs error carrying an errno, the way node throws them — the signal the scan branches on. */
const errnoError = (code: string, text: string): Error => {
  return Object.assign(new Error(text), { code });
};

/** @description `entries` are the root's children; `directories` are real clones (`.git` is a dir). */
const withRoot = (options: {
  /** Paths that do not exist on disk — e.g. a worktree git still reports after deletion. */
  readonly absent?: readonly string[];
  readonly directories?: readonly string[];
  readonly entries: readonly string[];
  /** Directories that exist but have no `.git` at all — what a removed worktree leaves behind. */
  readonly husks?: readonly string[];
  /** The root was never created — the normal state of a repository with no worktrees. */
  readonly missing?: boolean;
  /** The root exists but cannot be read. */
  readonly unreadable?: boolean;
}): void => {
  mockReaddirSync.mockImplementation((path: string) => {
    if (options.missing === true) {
      throw errnoError(
        'ENOENT',
        `ENOENT: no such file or directory, scandir '${path}'`,
      );
    }
    if (options.unreadable === true) {
      throw errnoError(
        'EACCES',
        `EACCES: permission denied, scandir '${path}'`,
      );
    }
    return [...options.entries];
  });

  mockStatSync.mockImplementation((path: string) => {
    const owner = path.endsWith('/.git')
      ? path.slice(0, -'/.git'.length)
      : path;
    if (options.absent?.includes(owner) === true) {
      throw errnoError(
        'ENOENT',
        `ENOENT: no such file or directory, '${path}'`,
      );
    }
    if (path.endsWith('/.git') && options.husks?.includes(owner) === true) {
      throw errnoError(
        'ENOENT',
        `ENOENT: no such file or directory, '${path}'`,
      );
    }
    if (path.endsWith('/.git')) {
      const isClone = options.directories?.includes(owner) === true;
      return { isDirectory: () => isClone, isFile: () => !isClone };
    }
    return { isDirectory: () => true, isFile: () => false };
  });
};

/**
 * @description The root now comes from `OPENTHROTTLE_WORKTREE_ROOT` rather than a settings row, so tests set it the way a
 * user would. `beforeEach` blanks it first: without that these assertions would depend on whatever
 * the developer happens to have in their own `.env`.
 */
const build = (
  checkouts: readonly RepositoryCheckout[],
  worktreeRoot: string | null = null,
): WorktreeDiscoveryService => {
  vi.stubEnv('OPENTHROTTLE_WORKTREE_ROOT', worktreeRoot ?? '');

  return new WorktreeDiscoveryService(
    createMock<LoggerService>(),
    asMock<RepositoryCheckoutsRepository>({
      ...createRepositoryCheckoutsRepositoryMock(),
      listByUserId: vi.fn().mockResolvedValue([...checkouts]),
    }),
    asMock<UserWorkspaceSettingsRepository>(
      createUserWorkspaceSettingsRepositoryMock(),
    ),
    new GitRunnerService(),
  );
};

describe('WorktreeDiscoveryService', () => {
  beforeEach(() => {
    mockExecFile.mockReset();
    mockReaddirSync.mockReset();
    mockReadFileSync.mockReset();
    // No checkout `.env` by default — the ladder's checkout-env rung stays silent.
    mockReadFileSync.mockImplementation(() => {
      throw errnoError('ENOENT', 'ENOENT: no such file or directory');
    });
    mockRealpathSync.mockReset();
    mockStatSync.mockReset();
    vi.stubEnv('OPENTHROTTLE_WORKTREE_ROOT', '');
    withSymlinks();
  });

  it('unions both sources and reports which found each worktree', async () => {
    scriptGit({
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
    });
    withRoot({ entries: ['wt-b'] });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees.map((worktree) => worktree.path)).toEqual([
      `${ROOT}/wt-a`,
      `${ROOT}/wt-b`,
    ]);
    expect(result.worktrees[0]?.sources).toEqual([
      WORKTREE_DISCOVERY_SOURCE.GIT_WORKTREE_LIST,
    ]);
    expect(result.worktrees[1]?.sources).toEqual([
      WORKTREE_DISCOVERY_SOURCE.ROOT_SCAN,
    ]);
    expect(result.worktreeRoot).toBe(ROOT);
    expect(result.rootSource).toBe('default');
    expect(result.warnings).toEqual([]);
  });

  it('lists a worktree found by both sources exactly once', async () => {
    scriptGit({
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
    });
    withRoot({ entries: ['wt-a'] });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees).toHaveLength(1);
    expect(result.worktrees[0]?.sources).toEqual([
      WORKTREE_DISCOVERY_SOURCE.GIT_WORKTREE_LIST,
      WORKTREE_DISCOVERY_SOURCE.ROOT_SCAN,
    ]);
  });

  it('dedupes a symlinked root against the direct path', async () => {
    withSymlinks({ [`/symlinked/wt-a`]: `${ROOT}/wt-a` });
    scriptGit({
      worktreeList: `worktree ${PRIMARY}\n\nworktree /symlinked/wt-a\n`,
    });
    withRoot({ entries: ['wt-a'] });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees).toHaveLength(1);
    expect(result.worktrees[0]?.path).toBe(`${ROOT}/wt-a`);
  });

  it('excludes a real clone sitting in the worktree root', async () => {
    scriptGit({});
    withRoot({
      directories: [`${ROOT}/a-clone`],
      entries: ['a-clone', 'wt-a'],
    });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees.map((worktree) => worktree.name)).toEqual(['wt-a']);
  });

  it('flags an unregistered worktree and resolves its repository from the common dir', async () => {
    scriptGit({
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
    });
    withRoot({ entries: [] });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees[0]).toMatchObject({
      branch: 'openthrottle/wt-a',
      checkoutId: null,
      commonDir: `${PRIMARY}/.git`,
      repositoryId: 'repo-1',
    });
  });

  it('carries the registered checkout id when the path is already registered', async () => {
    scriptGit({
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
    });
    withRoot({ entries: [] });

    const registered = checkout({
      filesystemPath: `${ROOT}/wt-a`,
      id: 'checkout-wt-a',
      kind: 'worktree',
    });

    const result = await build([checkout(), registered]).discover(USER);

    expect(result.worktrees[0]?.checkoutId).toBe('checkout-wt-a');
  });

  it('reports dirty and ahead signals for classification', async () => {
    scriptGit({
      revList: '3\n',
      status: ' M app/foo.ts\n',
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
    });
    withRoot({ entries: [] });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees[0]).toMatchObject({ aheadCount: 3, dirty: true });
  });

  it('warns and returns a partial result when a git probe fails', async () => {
    scriptGit({
      fail: new Set(['status']),
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
    });
    withRoot({ entries: [] });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees).toHaveLength(1);
    expect(result.worktrees[0]?.dirty).toBeNull();
    expect(result.warnings.join('\n')).toMatch(/git status --porcelain/);
    expect(result.problems.map((entry) => entry.kind)).toContain(
      WORKTREE_DISCOVERY_PROBLEM.PROBE_FAILED,
    );
  });

  it('says nothing when the root does not exist — a repository with no worktrees is healthy', async () => {
    scriptGit({});
    withRoot({ entries: [], missing: true });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees).toEqual([]);
    expect(result.problems).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('returns an empty list plus one problem when the root exists but cannot be read', async () => {
    scriptGit({});
    withRoot({ entries: [], unreadable: true });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees).toEqual([]);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]).toMatchObject({
      kind: WORKTREE_DISCOVERY_PROBLEM.ROOT_UNREADABLE,
      path: ROOT,
    });
    expect(result.warnings[0]).toMatch(/could not be read/);
  });

  it('reports every resolved root, not just the first', async () => {
    const other = '/Users/someone/code/other';
    scriptGit({});
    mockReaddirSync.mockImplementation((path: string) => {
      if (path === ROOT) return ['wt-a'];
      throw errnoError(
        'ENOENT',
        `ENOENT: no such file or directory, scandir '${path}'`,
      );
    });
    mockStatSync.mockImplementation(() => ({
      isDirectory: () => true,
      isFile: () => true,
    }));

    const result = await build([
      checkout(),
      checkout({
        filesystemPath: other,
        id: 'checkout-other',
        repositoryId: 'repo-other',
      }),
    ]).discover(USER);

    expect(result.scannedRoots).toHaveLength(2);
    expect(result.scannedRoots[0]).toMatchObject({
      exists: true,
      path: ROOT,
      worktreeCount: 1,
    });
    expect(result.scannedRoots[1]).toMatchObject({
      exists: false,
      worktreeCount: 0,
    });
    expect(result.worktreeRoot).toBe(ROOT);
    expect(result.problems).toEqual([]);
  });

  it('carries the configured base root onto each scanned root, one per distinct checkout-env value', async () => {
    const other = '/Users/someone/code/other';
    scriptGit({});
    withRoot({ entries: [] });
    mockReadFileSync.mockImplementation((path: string) => {
      if (path === `${PRIMARY}/.env`) {
        return 'OPENTHROTTLE_WORKTREE_ROOT=/srv/wt-a/\n';
      }
      if (path === `${other}/.env`) {
        return 'OPENTHROTTLE_WORKTREE_ROOT="~/wt-b"\n';
      }
      throw errnoError('ENOENT', 'ENOENT: no such file or directory');
    });

    const result = await build([
      checkout(),
      checkout({
        filesystemPath: other,
        id: 'checkout-other',
        repositoryId: 'repo-other',
      }),
    ]).discover(USER);

    expect(result.scannedRoots).toEqual([
      expect.objectContaining({
        baseRoot: '/srv/wt-a',
        path: '/srv/wt-a/openthrottle',
        source: 'checkout-env',
      }),
      expect.objectContaining({
        baseRoot: join(homedir(), 'wt-b'),
        path: join(homedir(), 'wt-b', 'other'),
        source: 'checkout-env',
      }),
    ]);
  });

  it('reports the default base root without the <org>/<repo> suffix', async () => {
    scriptGit({});
    withRoot({ entries: [] });

    const result = await build([checkout()]).discover(USER);

    expect(result.scannedRoots).toEqual([
      expect.objectContaining({
        baseRoot: join(homedir(), '.openthrottle', 'worktrees'),
        path: ROOT,
        source: 'default',
      }),
    ]);
  });

  it('prefers OPENTHROTTLE_WORKTREE_ROOT over the default', async () => {
    scriptGit({});
    withRoot({ entries: [] });

    const result = await build([checkout()], '/srv/worktrees').discover(USER);

    expect(result.worktreeRoot).toBe('/srv/worktrees/openthrottle');
    expect(result.rootSource).toBe('env');
    expect(mockReaddirSync).toHaveBeenCalledWith('/srv/worktrees/openthrottle');
  });

  it('namespaces the root by the origin remote it reads with async git', async () => {
    scriptGit({ remote: 'git@github.com:OpenThrottle/monorepo.git\n' });
    withRoot({ entries: [] });

    const result = await build([checkout()], '/srv/worktrees').discover(USER);

    expect(result.worktreeRoot).toBe('/srv/worktrees/OpenThrottle/monorepo');
    expect(mockExecFile).toHaveBeenCalledWith(
      'git',
      ['-C', PRIMARY, 'remote', 'get-url', 'origin'],
      expect.anything(),
      expect.any(Function),
    );
  });

  it('falls back to the basename, silently, when the origin lookup fails', async () => {
    scriptGit({ fail: new Set(['remote']) });
    withRoot({ entries: [] });

    const result = await build([checkout()], '/srv/worktrees').discover(USER);

    expect(result.worktreeRoot).toBe('/srv/worktrees/openthrottle');
    expect(result.problems).toEqual([]);
  });

  it('probes every primary concurrently and still reports problems in checkout order', async () => {
    const other = '/Users/someone/code/other';
    const pending: Array<() => void> = [];
    mockExecFile.mockImplementation(
      (
        _file: string,
        args: readonly string[],
        _options: unknown,
        callback: (error: Error | null, result?: { stdout: string }) => void,
      ) => {
        // Hold every probe until all primaries have started: a sequential scan would deadlock here.
        pending.push(() => {
          callback(
            new Error(`git ${args[2] ?? ''} exploded in ${args[1] ?? ''}`),
          );
        });
        if (pending.length === 4) pending.forEach((release) => release());
      },
    );
    withRoot({ entries: [] });

    const result = await build([
      checkout(),
      checkout({
        filesystemPath: other,
        id: 'checkout-other',
        repositoryId: 'repo-other',
      }),
    ]).discover(USER);

    expect(result.problems.map((entry) => entry.path)).toEqual([
      PRIMARY,
      other,
    ]);
  });

  it('reports a deleted worktree git still lists once, and never probes it', async () => {
    const dead = `${ROOT}/wt-dead`;
    scriptGit({
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${dead}\n`,
    });
    withRoot({ absent: [dead], entries: [] });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees).toEqual([]);
    expect(result.problems).toEqual([
      {
        detail: expect.any(String),
        kind: WORKTREE_DISCOVERY_PROBLEM.STALE_WORKTREE_ENTRY,
        path: dead,
        repositoryId: null,
      },
    ]);

    const probed = mockExecFile.mock.calls.map((call) => call[1][1]);
    expect(probed).not.toContain(dead);
  });

  it('attributes a registered folder that is not a git repository to its own row', async () => {
    const folder = '/Users/someone/Desktop/example-folder';
    scriptGit({
      notGitRepos: [folder],
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
    });
    withRoot({ entries: [] });

    const result = await build([
      checkout(),
      checkout({
        filesystemPath: folder,
        id: 'checkout-folder',
        repositoryId: 'repo-folder',
      }),
    ]).discover(USER);

    expect(result.problems).toEqual([
      {
        detail: expect.stringContaining('not a git repository'),
        kind: WORKTREE_DISCOVERY_PROBLEM.NOT_A_GIT_REPO,
        path: folder,
        repositoryId: 'repo-folder',
      },
    ]);
    // The other repository's worktrees are unaffected.
    expect(result.worktrees.map((worktree) => worktree.name)).toEqual(['wt-a']);
  });

  it('excludes stale entries from the cap, because they are not worktrees', async () => {
    const dead = `${ROOT}/wt-dead`;
    const names = Array.from(
      { length: MAX_DISCOVERED_WORKTREES },
      (_value, index) => `wt-${String(index).padStart(4, '0')}`,
    );
    scriptGit({
      worktreeList: `worktree ${PRIMARY}\n\nworktree ${dead}\n`,
    });
    withRoot({ absent: [dead], entries: names });

    const result = await build([checkout()]).discover(USER);

    expect(result.droppedCount).toBe(0);
    expect(result.problems.map((entry) => entry.kind)).toEqual([
      WORKTREE_DISCOVERY_PROBLEM.STALE_WORKTREE_ENTRY,
    ]);
  });

  it('derives the deprecated warnings field from the classified problems', async () => {
    scriptGit({});
    withRoot({ entries: [], unreadable: true });

    const result = await build([checkout()]).discover(USER);

    expect(result.warnings).toHaveLength(result.problems.length);
    expect(result.warnings[0]).toContain(ROOT);
    expect(result.warnings[0]).toContain('EACCES');
  });

  describe('missing registered checkouts', () => {
    const registeredWorktree = (name: string): RepositoryCheckout => {
      return checkout({
        filesystemPath: `${ROOT}/${name}`,
        id: `checkout-${name}`,
        kind: 'worktree',
      });
    };

    describe('when the registered worktree is live', () => {
      it('does not report it', async () => {
        scriptGit({
          worktreeList: `worktree ${PRIMARY}\n\nworktree ${ROOT}/wt-a\n`,
        });
        withRoot({ entries: ['wt-a'] });

        const result = await build([
          checkout(),
          registeredWorktree('wt-a'),
        ]).discover(USER);

        expect(result.missingCheckouts).toEqual([]);
      });
    });

    describe('when the path is gone', () => {
      it('reports it as PATH_GONE with the path as registered', async () => {
        const dead = `${ROOT}/wt-dead`;
        scriptGit({});
        withRoot({ absent: [dead], entries: [] });

        const result = await build([
          checkout(),
          registeredWorktree('wt-dead'),
        ]).discover(USER);

        expect(result.missingCheckouts).toEqual([
          {
            checkoutId: 'checkout-wt-dead',
            path: dead,
            reason: MISSING_CHECKOUT_REASON.PATH_GONE,
            repositoryId: 'repo-1',
          },
        ]);
      });
    });

    describe('when the path exists but is not a worktree', () => {
      it('reports a real clone as NOT_A_WORKTREE', async () => {
        const clone = `${ROOT}/a-clone`;
        scriptGit({});
        withRoot({ directories: [clone], entries: ['a-clone'] });

        const result = await build([
          checkout(),
          registeredWorktree('a-clone'),
        ]).discover(USER);

        expect(result.missingCheckouts).toEqual([
          expect.objectContaining({
            checkoutId: 'checkout-a-clone',
            reason: MISSING_CHECKOUT_REASON.NOT_A_WORKTREE,
          }),
        ]);
      });

      it('reports a registered husk as NOT_A_WORKTREE', async () => {
        const husk = `${ROOT}/wt-husk`;
        scriptGit({});
        withRoot({ entries: ['wt-husk'], husks: [husk] });

        const result = await build([
          checkout(),
          registeredWorktree('wt-husk'),
        ]).discover(USER);

        expect(result.missingCheckouts.map((entry) => entry.reason)).toEqual([
          MISSING_CHECKOUT_REASON.NOT_A_WORKTREE,
        ]);
      });
    });

    describe('when a husk directory sits in the root', () => {
      it('reports it once as ORPHAN_DIRECTORY and never probes it', async () => {
        const husk = `${ROOT}/loop-plan-fail-loudly`;
        scriptGit({});
        withRoot({ entries: ['loop-plan-fail-loudly', 'wt-a'], husks: [husk] });

        const result = await build([checkout()]).discover(USER);

        expect(result.worktrees.map((worktree) => worktree.name)).toEqual([
          'wt-a',
        ]);
        expect(result.problems).toEqual([
          {
            detail: expect.any(String),
            kind: WORKTREE_DISCOVERY_PROBLEM.ORPHAN_DIRECTORY,
            path: husk,
            repositoryId: null,
          },
        ]);
        const probed = mockExecFile.mock.calls.map((call) => call[1][1]);
        expect(probed).not.toContain(husk);
      });

      it('ignores dot-entries in the root', async () => {
        scriptGit({});
        withRoot({ entries: ['.cache'], husks: [`${ROOT}/.cache`] });

        const result = await build([checkout()]).discover(USER);

        expect(result.problems).toEqual([]);
      });
    });

    describe('when the primary cannot be read', () => {
      it('still matches a live worktree by probing its path, and still reports a gone one', async () => {
        const dead = `${ROOT}/wt-dead`;
        scriptGit({ fail: new Set(['worktree']) });
        withRoot({ absent: [dead], entries: ['wt-a'] });

        const result = await build([
          checkout(),
          registeredWorktree('wt-a'),
          registeredWorktree('wt-dead'),
        ]).discover(USER);

        expect(
          result.missingCheckouts.map((entry) => entry.checkoutId),
        ).toEqual(['checkout-wt-dead']);
        expect(result.problems.map((entry) => entry.kind)).toContain(
          WORKTREE_DISCOVERY_PROBLEM.PROBE_FAILED,
        );
      });
    });

    it('never reports a worktree dropped by the cap as missing', async () => {
      const names = Array.from(
        { length: MAX_DISCOVERED_WORKTREES + 1 },
        (_value, index) => `wt-${String(index).padStart(4, '0')}`,
      );
      const last = names.at(-1) ?? '';
      scriptGit({});
      withRoot({ entries: names });

      const result = await build([
        checkout(),
        registeredWorktree(last),
      ]).discover(USER);

      expect(result.droppedCount).toBe(1);
      expect(result.missingCheckouts).toEqual([]);
    });
  });

  it('counts and warns about worktrees dropped by the hard cap', async () => {
    const overflow = 5;
    const names = Array.from(
      { length: MAX_DISCOVERED_WORKTREES + overflow },
      (_value, index) => `wt-${String(index).padStart(4, '0')}`,
    );
    scriptGit({});
    withRoot({ entries: names });

    const result = await build([checkout()]).discover(USER);

    expect(result.worktrees).toHaveLength(MAX_DISCOVERED_WORKTREES);
    expect(result.droppedCount).toBe(overflow);
    expect(result.warnings.join('\n')).toMatch(
      new RegExp(`capped at ${MAX_DISCOVERED_WORKTREES}.*${overflow} more`),
    );
    expect(result.problems.map((entry) => entry.kind)).toContain(
      WORKTREE_DISCOVERY_PROBLEM.CAP_EXCEEDED,
    );
  });
});
