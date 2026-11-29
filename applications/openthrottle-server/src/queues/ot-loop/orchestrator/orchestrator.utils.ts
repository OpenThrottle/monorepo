import type { ConventionReviewReport } from '@openthrottle/openthrottle-agentic-loop';
import type { PlanRunCommandRunner } from '@openthrottle/openthrottle-agentic-utils';

import type { ReviewMergeBaseResult } from './orchestrator.types.ts';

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
    const base = await runCommand({
      args: ['merge-base', 'HEAD', `origin/${baseBranch}`],
      command: 'git',
      cwd,
    });
    const mergeBase = base.stdout.trim();

    if (base.exitCode !== 0 || mergeBase === '') {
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
