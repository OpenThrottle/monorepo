import { matchesGlob } from 'node:path';

import type { ConventionReviewReport } from '@openthrottle/openthrottle-agentic-loop';
import type { PlanRunCommandRunner } from '@openthrottle/openthrottle-agentic-utils';

import type {
  GitLinesResult,
  ReviewMergeBaseResult,
} from './orchestrator.types.ts';

/**
 * @description `git merge-base HEAD origin/<baseBranch>`: the trimmed sha, or `undefined` when git
 * finds none. Throws only when the runner itself throws.
 */
export const resolveMergeBase = async (input: {
  readonly baseBranch: string;
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<string | undefined> => {
  const { baseBranch, cwd, runCommand } = input;
  const base = await runCommand({
    args: ['merge-base', 'HEAD', `origin/${baseBranch}`],
    command: 'git',
    cwd,
  });
  const mergeBase = base.stdout.trim();

  return base.exitCode === 0 && mergeBase !== '' ? mergeBase : undefined;
};

/**
 * @description Finds `git merge-base HEAD origin/<baseBranch>` and checks the branch has commits
 * beyond it (docs/workflows/ot-loop-job.md § 13). Never throws: a failing git is a skip.
 */
export const resolveReviewMergeBase = async (input: {
  readonly baseBranch: string;
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<ReviewMergeBaseResult> => {
  const { baseBranch, cwd, runCommand } = input;

  try {
    const mergeBase = await resolveMergeBase({ baseBranch, cwd, runCommand });

    if (mergeBase === undefined) {
      return {
        kind: 'skipped',
        reason: `no merge-base with origin/${baseBranch}`,
      };
    }

    const count = await runCommand({
      args: ['rev-list', '--count', `${mergeBase}..HEAD`],
      command: 'git',
      cwd,
    });

    if (count.exitCode !== 0 || Number(count.stdout.trim()) === 0) {
      return { kind: 'skipped', reason: `the branch has no commits to review` };
    }

    return { kind: 'ok', mergeBase };
  } catch {
    return { kind: 'skipped', reason: `git could not find a merge-base` };
  }
};

/**
 * @description `git reset --hard <sha>` then `git clean -fd` (which keeps the ignored `.ot-loop/`),
 * so a reviewer that touched the tree leaves nothing behind. Throws when git refuses.
 */
export const resetWorktreeTo = async (input: {
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
  readonly sha: string;
}): Promise<void> => {
  const { cwd, runCommand, sha } = input;
  const reset = await runCommand({
    args: ['reset', '--hard', sha],
    command: 'git',
    cwd,
  });

  if (reset.exitCode !== 0) {
    throw new Error(`git reset --hard ${sha} failed: ${reset.stderr}`);
  }

  const clean = await runCommand({
    args: ['clean', '-fd'],
    command: 'git',
    cwd,
  });

  if (clean.exitCode !== 0) {
    throw new Error(`git clean -fd failed: ${clean.stderr}`);
  }
};

/** @description One plan-output line saying what the convention review did. */
export const summarizeConventionReview = (
  report: ConventionReviewReport,
): string => {
  if (report.kind === 'skipped') {
    return `convention review skipped: ${report.reason}`;
  }

  if (report.kind === 'failed') {
    return `convention review did not run: ${report.reason}`;
  }

  if (report.clean) {
    return `convention review: clean`;
  }

  return `convention review: ${report.stillFiring.length} still firing, ${report.suggestions.length} suggestion(s), ${report.outOfScope.length} out of scope`;
};

/**
 * @description Whether a changed path matches the repo's `uiVerification.migrationsGlob` (§ 14),
 * a glob relative to the repo root.
 */
export const isMigrationPath = (
  path: string,
  migrationsGlob: string,
): boolean => {
  return matchesGlob(path, migrationsGlob);
};

const listLines = async (input: {
  readonly args: readonly string[];
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<GitLinesResult> => {
  const result = await input.runCommand({
    args: [...input.args],
    command: 'git',
    cwd: input.cwd,
  });

  if (result.exitCode !== 0) {
    return {
      kind: 'failed',
      message: `git ${input.args.join(' ')} failed: ${result.stderr}`,
    };
  }

  return {
    kind: 'ok',
    lines: result.stdout.split('\n').filter((line) => line.trim() !== ''),
  };
};

const listCommittedAdds = async (input: {
  readonly cwd: string;
  readonly mergeBase: string | undefined;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<GitLinesResult> => {
  const { cwd, mergeBase, runCommand } = input;

  if (mergeBase === undefined) {
    return { kind: 'ok', lines: [] };
  }

  return listLines({
    args: ['diff', '--name-only', '--diff-filter=A', `${mergeBase}...HEAD`],
    cwd,
    runCommand,
  });
};

/**
 * @description Whether the branch adds a migration (§ 14): any added file under a
 * file matching `migrationsGlob` in `git diff --diff-filter=A <merge-base>...HEAD`, staged
 * adds, or untracked files. A branch whose merge-base cannot be found reads as "adds none", because
 * the shared-DB migration guard refuses a stray migration anyway. Never throws.
 */
export const branchAddsMigration = async (input: {
  readonly baseBranch: string;
  readonly cwd: string;
  readonly migrationsGlob: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<boolean> => {
  const { baseBranch, cwd, migrationsGlob, runCommand } = input;

  try {
    const mergeBase = await resolveMergeBase({ baseBranch, cwd, runCommand });
    const listings = await Promise.all([
      listCommittedAdds({ cwd, mergeBase, runCommand }),
      listLines({
        args: ['diff', '--name-only', '--diff-filter=A', 'HEAD'],
        cwd,
        runCommand,
      }),
      listLines({
        args: ['ls-files', '--others', '--exclude-standard'],
        cwd,
        runCommand,
      }),
    ]);

    const paths: string[] = [];

    for (const listing of listings) {
      if (listing.kind === 'failed') {
        return false;
      }

      paths.push(...listing.lines);
    }

    return paths.some((path) => isMigrationPath(path, migrationsGlob));
  } catch {
    return false;
  }
};
