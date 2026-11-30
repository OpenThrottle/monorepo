import { describe, expect, it } from 'vitest';

import { PLAN_TASK_FAILURE_CASES } from '../plan-task-failure-cases.ts';

const countOf = (
  predicate: (testCase: (typeof PLAN_TASK_FAILURE_CASES)[number]) => boolean,
): number => {
  return PLAN_TASK_FAILURE_CASES.filter(predicate).length;
};

describe('PLAN_TASK_FAILURE_CASES', () => {
  it('holds the 22 human fails and 11 contrast passes, each once', () => {
    const ids = PLAN_TASK_FAILURE_CASES.map((testCase) => {
      return testCase.trajectoryId;
    });

    expect(new Set(ids).size).toBe(ids.length);
    expect(countOf((testCase) => testCase.humanVerdict === 'fail')).toBe(22);
    expect(countOf((testCase) => testCase.humanVerdict === 'pass')).toBe(11);
  });

  it('matches the signed-off fail counts per failure type', () => {
    const fails = (type: string): number => {
      return countOf((testCase) => {
        return (
          testCase.humanVerdict === 'fail' && testCase.failureType === type
        );
      });
    };

    expect([fails('F11'), fails('F1'), fails('F12'), fails('F7')]).toEqual([
      10, 9, 1, 2,
    ]);
  });

  it('puts every failure type with more than one fail on both sides of the split, roughly 60/40', () => {
    const types = new Set(
      PLAN_TASK_FAILURE_CASES.map((testCase) => {
        return testCase.failureType;
      }),
    );

    types.forEach((type) => {
      const typeFails = PLAN_TASK_FAILURE_CASES.filter((testCase) => {
        return (
          testCase.failureType === type && testCase.humanVerdict === 'fail'
        );
      });
      const sides = new Set(
        typeFails.map((testCase) => {
          return testCase.split;
        }),
      );
      // A type with a single fail (F12 since plan c083bc01) can only be on one side.
      const expected = typeFails.length > 1 ? ['dev', 'test'] : ['test'];

      expect([type, [...sides].toSorted()]).toEqual([type, expected]);
    });

    const dev = countOf((testCase) => testCase.split === 'dev');

    expect(dev / PLAN_TASK_FAILURE_CASES.length).toBeGreaterThan(0.5);
    expect(dev / PLAN_TASK_FAILURE_CASES.length).toBeLessThan(0.65);
  });
});
