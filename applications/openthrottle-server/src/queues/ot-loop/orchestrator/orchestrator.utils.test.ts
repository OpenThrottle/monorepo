import type { ReviewFinding } from '@openthrottle/openthrottle-agentic-loop';
import type {
  PlanRunCommandResult,
  PlanRunCommandRunner,
} from '@openthrottle/openthrottle-agentic-utils';
import { describe, expect, it, vi } from 'vitest';

import {
  branchAddsMigration,
  isMigrationPath,
  resetWorktreeTo,
  resolveReviewMergeBase,
  summarizeConventionReview,
} from './orchestrator.utils.ts';

interface RecordedCall {
  readonly args: readonly string[];
  readonly command: string;
  readonly cwd: string;
}

const result = (
  overrides: Partial<PlanRunCommandResult> = {},
): PlanRunCommandResult => {
  return { exitCode: 0, stderr: '', stdout: '', ...overrides };
};

/** @description A fake runner that answers each call in order and records what it was asked. */
const scriptedRunner = (
  responses: readonly (PlanRunCommandResult | Error)[],
): {
  readonly calls: RecordedCall[];
  readonly runCommand: PlanRunCommandRunner;
} => {
  const calls: RecordedCall[] = [];
  const runCommand: PlanRunCommandRunner = async (params) => {
    calls.push({
      args: params.args,
      command: params.command,
      cwd: params.cwd,
    });
    const next = responses[calls.length - 1];

    if (next instanceof Error) {
      throw next;
    }

    return next ?? result();
  };

  return { calls, runCommand };
};

const finding = (id: string): ReviewFinding => {
  return {
    id,
    location: 'a.ts:1',
    message: 'msg',
    rule: null,
    severity: 'suggestion',
  };
};

describe('resolveReviewMergeBase', () => {
  const input = { baseBranch: 'main', cwd: '/work' };

  describe('when the merge-base command fails', () => {
    it('skips naming the base branch', async () => {
      const { calls, runCommand } = scriptedRunner([
        result({ exitCode: 1, stderr: 'fatal' }),
      ]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome).toEqual({
        kind: 'skipped',
        reason: 'no merge-base with origin/main',
      });
      expect(calls).toHaveLength(1);
      expect(calls[0]).toEqual({
        args: ['merge-base', 'HEAD', 'origin/main'],
        command: 'git',
        cwd: '/work',
      });
    });

    it('skips when git exits 0 with empty stdout', async () => {
      const { runCommand } = scriptedRunner([result({ stdout: '  \n' })]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome.kind).toBe('skipped');
    });
  });

  describe('when the branch has no commits beyond the merge-base', () => {
    it('skips with a reason when rev-list counts 0', async () => {
      const { calls, runCommand } = scriptedRunner([
        result({ stdout: 'abc123\n' }),
        result({ stdout: '0\n' }),
      ]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome).toEqual({
        kind: 'skipped',
        reason: 'the branch has no commits to review',
      });
      expect(calls[1]?.args).toEqual(['rev-list', '--count', 'abc123..HEAD']);
    });
  });

  describe('when rev-list fails', () => {
    it('skips on a non-zero exit', async () => {
      const { runCommand } = scriptedRunner([
        result({ stdout: 'abc123' }),
        result({ exitCode: 128, stderr: 'bad' }),
      ]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome.kind).toBe('skipped');
    });

    it('skips when the count is empty (Number("") is 0)', async () => {
      const { runCommand } = scriptedRunner([
        result({ stdout: 'abc123' }),
        result({ stdout: '' }),
      ]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome.kind).toBe('skipped');
    });

    it('treats a non-numeric count as reviewable (NaN is not 0)', async () => {
      const { runCommand } = scriptedRunner([
        result({ stdout: 'abc123' }),
        result({ stdout: 'garbage' }),
      ]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome).toEqual({ kind: 'ok', mergeBase: 'abc123' });
    });
  });

  describe('when the branch has commits to review', () => {
    it('returns the trimmed merge-base sha', async () => {
      const { runCommand } = scriptedRunner([
        result({ stdout: ' deadbeef \n' }),
        result({ stdout: '3\n' }),
      ]);

      const outcome = await resolveReviewMergeBase({
        baseBranch: 'develop',
        cwd: '/work',
        runCommand,
      });

      expect(outcome).toEqual({ kind: 'ok', mergeBase: 'deadbeef' });
    });
  });

  describe('when the runner throws', () => {
    it('never throws, returning a skip', async () => {
      const { runCommand } = scriptedRunner([new Error('spawn git ENOENT')]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome).toEqual({
        kind: 'skipped',
        reason: 'git could not find a merge-base',
      });
    });

    it('also skips when the second call throws', async () => {
      const { runCommand } = scriptedRunner([
        result({ stdout: 'abc123' }),
        new Error('boom'),
      ]);

      const outcome = await resolveReviewMergeBase({ ...input, runCommand });

      expect(outcome.kind).toBe('skipped');
    });
  });
});

describe('resetWorktreeTo', () => {
  describe('when both commands succeed', () => {
    it('runs reset --hard then clean -fd in the cwd and resolves', async () => {
      const { calls, runCommand } = scriptedRunner([result(), result()]);

      await expect(
        resetWorktreeTo({ cwd: '/work', runCommand, sha: 'abc123' }),
      ).resolves.toBeUndefined();

      expect(calls).toEqual([
        { args: ['reset', '--hard', 'abc123'], command: 'git', cwd: '/work' },
        { args: ['clean', '-fd'], command: 'git', cwd: '/work' },
      ]);
    });
  });

  describe('when reset fails', () => {
    it('throws with the sha and stderr, and never cleans', async () => {
      const { calls, runCommand } = scriptedRunner([
        result({ exitCode: 128, stderr: 'bad object' }),
      ]);

      await expect(
        resetWorktreeTo({ cwd: '/work', runCommand, sha: 'abc123' }),
      ).rejects.toThrow('git reset --hard abc123 failed: bad object');
      expect(calls).toHaveLength(1);
    });
  });

  describe('when clean fails', () => {
    it('throws with stderr after the reset ran', async () => {
      const { calls, runCommand } = scriptedRunner([
        result(),
        result({ exitCode: 1, stderr: 'locked' }),
      ]);

      await expect(
        resetWorktreeTo({ cwd: '/work', runCommand, sha: 'abc123' }),
      ).rejects.toThrow('git clean -fd failed: locked');
      expect(calls).toHaveLength(2);
    });
  });

  describe('when the runner itself rejects', () => {
    it('propagates the rejection', async () => {
      const runCommand = vi
        .fn<PlanRunCommandRunner>()
        .mockRejectedValue(new Error('spawn failed'));

      await expect(
        resetWorktreeTo({ cwd: '/work', runCommand, sha: 'abc123' }),
      ).rejects.toThrow('spawn failed');
    });
  });
});

describe('summarizeConventionReview', () => {
  describe('when the review was skipped', () => {
    it('includes the reason', () => {
      const summary = summarizeConventionReview({
        kind: 'skipped',
        reason: 'disabled by config',
      });

      expect(summary).toContain('skipped');
      expect(summary).toContain('disabled by config');
    });
  });

  describe('when the review failed', () => {
    it('includes the reason and says it did not run', () => {
      const summary = summarizeConventionReview({
        kind: 'failed',
        reason: 'agent crashed',
      });

      expect(summary).toContain('did not run');
      expect(summary).toContain('agent crashed');
    });
  });

  describe('when the review ran clean', () => {
    it('says clean and carries no counts', () => {
      const summary = summarizeConventionReview({
        clean: true,
        kind: 'reviewed',
        outOfScope: [],
        stillFiring: [],
        suggestions: [],
      });

      expect(summary).toContain('clean');
      expect(summary).not.toMatch(/\d/);
    });

    it('prefers clean even when out-of-scope lines exist', () => {
      const summary = summarizeConventionReview({
        clean: true,
        kind: 'reviewed',
        outOfScope: ['elsewhere'],
        stillFiring: [],
        suggestions: [],
      });

      expect(summary).toContain('clean');
    });
  });

  describe('when the review found issues', () => {
    it('reports the still-firing, suggestion and out-of-scope counts', () => {
      const summary = summarizeConventionReview({
        clean: false,
        kind: 'reviewed',
        outOfScope: ['a', 'b', 'c'],
        stillFiring: [finding('f1')],
        suggestions: [finding('s1'), finding('s2')],
      });

      expect(summary).toContain('1 still firing');
      expect(summary).toContain('2 suggestion(s)');
      expect(summary).toContain('3 out of scope');
      expect(summary).not.toContain('clean');
    });

    it('reports zeros for empty lists when not clean', () => {
      const summary = summarizeConventionReview({
        clean: false,
        kind: 'reviewed',
        outOfScope: [],
        stillFiring: [],
        suggestions: [],
      });

      expect(summary).toContain('0 still firing');
      expect(summary).toContain('0 suggestion(s)');
      expect(summary).toContain('0 out of scope');
    });
  });
});

const GLOB = 'databases/*/migrations/**';

describe('isMigrationPath', () => {
  it('matches a file under a databases/<name>/migrations directory', () => {
    expect(
      isMigrationPath('databases/openthrottle/migrations/101_x.sql', GLOB),
    ).toBe(true);
    expect(isMigrationPath('databases/cms/migrations/1.sql', GLOB)).toBe(true);
  });

  it('does not match other paths', () => {
    expect(isMigrationPath('databases/openthrottle/README.md', GLOB)).toBe(
      false,
    );
    expect(isMigrationPath('packages/x/migrations/1.sql', GLOB)).toBe(false);
  });

  it('follows the configured glob, not a built-in layout', () => {
    expect(isMigrationPath('db/migrate/1.rb', 'db/migrate/*.rb')).toBe(true);
    expect(isMigrationPath('databases/cms/migrations/1.sql', 'db/**')).toBe(
      false,
    );
  });
});

describe('branchAddsMigration', () => {
  const run = async (responses: readonly (PlanRunCommandResult | Error)[]) => {
    const { calls, runCommand } = scriptedRunner(responses);
    const added = await branchAddsMigration({
      baseBranch: 'main',
      cwd: '/wt',
      migrationsGlob: GLOB,
      runCommand,
    });

    return { added, calls };
  };

  it('is true for a migration added since the merge-base', async () => {
    const { added, calls } = await run([
      result({ stdout: 'abc\n' }),
      result({ stdout: 'a.ts\ndatabases/openthrottle/migrations/101_x.sql\n' }),
      result(),
      result(),
    ]);

    expect(added).toBe(true);
    expect(calls[1]?.args).toEqual([
      'diff',
      '--name-only',
      '--diff-filter=A',
      'abc...HEAD',
    ]);
  });

  it('is true for an uncommitted add (staged or untracked)', async () => {
    const staged = await run([
      result({ stdout: 'abc\n' }),
      result(),
      result({ stdout: 'databases/cms/migrations/9_y.sql\n' }),
      result(),
    ]);
    const untracked = await run([
      result({ stdout: 'abc\n' }),
      result(),
      result(),
      result({ stdout: 'databases/cms/migrations/9_y.sql\n' }),
    ]);

    expect(staged.added).toBe(true);
    expect(untracked.added).toBe(true);
  });

  it('is false when the branch adds no migration', async () => {
    const { added } = await run([
      result({ stdout: 'abc\n' }),
      result({ stdout: 'src/a.ts\n' }),
      result(),
      result(),
    ]);

    expect(added).toBe(false);
  });

  it('still checks uncommitted adds when no merge-base is found', async () => {
    const { added } = await run([
      result({ exitCode: 1 }),
      result({ stdout: 'databases/cms/migrations/9_y.sql\n' }),
      result(),
    ]);

    expect(added).toBe(true);
  });

  it('is false, never a throw, when git fails', async () => {
    const { added } = await run([
      result({ stdout: 'abc\n' }),
      result({ exitCode: 128, stderr: 'fatal' }),
      result(),
      result(),
    ]);

    expect(added).toBe(false);
  });
});
