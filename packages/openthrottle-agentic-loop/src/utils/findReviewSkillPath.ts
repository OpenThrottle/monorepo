import { join } from 'node:path';

import { REVIEW_SKILL_PATHS } from '../data/review.ts';
import type { ResolverFs } from '../types/validation.ts';

/** @public */
export interface FindReviewSkillPathInput {
  readonly fs: ResolverFs;
  readonly worktreeRoot: string;
}

const firstExisting = async (
  input: FindReviewSkillPathInput,
  candidates: readonly string[],
): Promise<string | undefined> => {
  const [candidate, ...rest] = candidates;

  if (candidate === undefined) {
    return undefined;
  }

  if (await input.fs.exists(join(input.worktreeRoot, candidate))) {
    return candidate;
  }

  return firstExisting(input, rest);
};

/**
 * @description The review skill's path relative to the worktree root: the first of
 * `skills/ot-code-review/SKILL.md` and `.agents/skills/ot-code-review/SKILL.md` that exists, else
 * `undefined` (docs/workflows/ot-loop-job.md § 13).
 * @public
 */
export const findReviewSkillPath = (
  input: FindReviewSkillPathInput,
): Promise<string | undefined> => {
  return firstExisting(input, REVIEW_SKILL_PATHS);
};
