import { describe, expect, it } from 'vitest';

import { PLAN_TASK_FAILURE_CASES } from '../plan-task-failure-cases.ts';

const countOf = (
  predicate: (testCase: (typeof PLAN_TASK_FAILURE_CASES)[number]) => boolean,
): number => {
  return PLAN_TASK_FAILURE_CASES.filter(predicate).length;
};

describe('PLAN_TASK_FAILURE_CASES', () => {
  it('holds the 24 round-3 human fails and 8 contrast passes, each once', () => {
    const ids = PLAN_TASK_FAILURE_CASES.map((testCase) => {
      return testCase.trajectoryId;
    });

    expect(new Set(ids).size).toBe(ids.length);
    expect(countOf((testCase) => testCase.humanVerdict === 'fail')).toBe(24);
    expect(countOf((testCase) => testCase.humanVerdict === 'pass')).toBe(8);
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
      10, 9, 3, 2,
    ]);
  });

  it('puts every failure type on both sides of the split, roughly 60/40', () => {
    const types = new Set(
      PLAN_TASK_FAILURE_CASES.map((testCase) => {
        return testCase.failureType;
      }),
    );

    types.forEach((type) => {
      const sides = new Set(
        PLAN_TASK_FAILURE_CASES.filter((testCase) => {
          return (
            testCase.failureType === type && testCase.humanVerdict === 'fail'
          );
        }).map((testCase) => {
          return testCase.split;
        }),
      );

      expect([type, [...sides].toSorted()]).toEqual([type, ['dev', 'test']]);
    });

    const dev = countOf((testCase) => testCase.split === 'dev');

    expect(dev / PLAN_TASK_FAILURE_CASES.length).toBeGreaterThan(0.5);
    expect(dev / PLAN_TASK_FAILURE_CASES.length).toBeLessThan(0.65);
  });
});
