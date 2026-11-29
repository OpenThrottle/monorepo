import { describe, expect, it } from 'vitest';

import { findReviewSkillPath } from '../findReviewSkillPath.ts';

const fsWith = (present: readonly string[]) => {
  return {
    exists: (path: string) => Promise.resolve(present.includes(path)),
    readFile: () => Promise.resolve(undefined),
  };
};

describe('findReviewSkillPath', () => {
  it('prefers skills/ over .agents/skills/', async () => {
    const path = await findReviewSkillPath({
      fs: fsWith([
        '/wt/skills/ot-code-review/SKILL.md',
        '/wt/.agents/skills/ot-code-review/SKILL.md',
      ]),
      worktreeRoot: '/wt',
    });

    expect(path).toBe('skills/ot-code-review/SKILL.md');
  });

  it('falls back to .agents/skills/', async () => {
    const path = await findReviewSkillPath({
      fs: fsWith(['/wt/.agents/skills/ot-code-review/SKILL.md']),
      worktreeRoot: '/wt',
    });

    expect(path).toBe('.agents/skills/ot-code-review/SKILL.md');
  });

  it('returns undefined when neither exists', async () => {
    expect(
      await findReviewSkillPath({ fs: fsWith([]), worktreeRoot: '/wt' }),
    ).toBeUndefined();
  });
});
