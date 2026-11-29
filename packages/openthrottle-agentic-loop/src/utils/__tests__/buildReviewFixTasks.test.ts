import { describe, expect, it } from 'vitest';

import { buildReviewFixTasks } from '../buildReviewFixTasks.ts';
import { makeFinding } from './loop-fakes.ts';

describe('buildReviewFixTasks', () => {
  it('builds a refactor task per finding', () => {
    const { overflow, tasks } = buildReviewFixTasks([makeFinding('a')]);

    expect(overflow).toEqual([]);
    expect(tasks).toEqual([
      {
        category: 'refactor',
        description: `message for a\n\nRule: docs/rule.md#x\n\nFix only this finding; do not change anything else.`,
        title: 'Fix review finding a at src/a.ts:1',
      },
    ]);
  });

  it('omits the rule line when there is no rule', () => {
    const { tasks } = buildReviewFixTasks([makeFinding('a', { rule: null })]);

    expect(tasks[0]?.description).not.toContain('Rule:');
  });

  it('caps the title at 200 characters', () => {
    const { tasks } = buildReviewFixTasks([
      makeFinding('a', { location: 'x'.repeat(300) }),
    ]);

    expect(tasks[0]?.title).toHaveLength(200);
  });

  it('puts findings past the cap in overflow', () => {
    const findings = ['a', 'b', 'c'].map((id) => makeFinding(id));
    const { overflow, tasks } = buildReviewFixTasks(findings, 2);

    expect(tasks).toHaveLength(2);
    expect(overflow.map((entry) => entry.id)).toEqual(['c']);
  });

  it('defaults the cap to 10', () => {
    const findings = Array.from({ length: 12 }, (_, index) =>
      makeFinding(`f${index}`),
    );

    expect(buildReviewFixTasks(findings).overflow).toHaveLength(2);
  });
});
