import { describe, expect, it } from 'vitest';

import { buildReviewPrompt } from '../buildReviewPrompt.ts';

describe('buildReviewPrompt', () => {
  const prompt = buildReviewPrompt({
    mergeBase: 'abc123',
    skillPath: 'skills/ot-code-review/SKILL.md',
  });

  it('names the skill and the merge-base diff', () => {
    expect(prompt).toContain('Read skills/ot-code-review/SKILL.md');
    expect(prompt).toContain('git diff abc123...HEAD');
  });

  it('forbids edits and describes the result file', () => {
    expect(prompt).toContain('Do not change any file.');
    expect(prompt).toContain('.ot-loop/review.json');
    expect(prompt).toContain('"fix_before_pr"');
  });

  it('names no slash command or MCP', () => {
    expect(prompt).not.toMatch(/^\/[a-z-]+|\bMCP\b/m);
  });
});
