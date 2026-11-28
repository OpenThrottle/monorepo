import { describe, expect, it } from 'vitest';

import { F1_JUDGE_CASES } from '../plan-task-f1-judge-cases.ts';
import { PLAN_TASK_FAILURE_CASES } from '../plan-task-failure-cases.ts';

describe('F1_JUDGE_CASES', () => {
  it('holds 50 distinct cases: 9 F1 fails, 20 flagged and 21 clean passes', () => {
    const ids = new Set(
      F1_JUDGE_CASES.map((testCase) => testCase.trajectoryId),
    );
    const kinds = F1_JUDGE_CASES.map((testCase) => testCase.kind);

    expect(ids.size).toBe(50);
    expect(kinds.filter((kind) => kind === 'f1-fail')).toHaveLength(9);
    expect(kinds.filter((kind) => kind === 'flagged')).toHaveLength(20);
    expect(kinds.filter((kind) => kind === 'clean')).toHaveLength(21);
  });

  it('keeps every F1 fail on the side the plan-task failures dataset put it', () => {
    F1_JUDGE_CASES.filter((testCase) => testCase.kind === 'f1-fail').forEach(
      (testCase) => {
        const twin = PLAN_TASK_FAILURE_CASES.find(
          (entry) => entry.trajectoryId === testCase.trajectoryId,
        );

        expect([testCase.trajectoryId, twin?.split]).toEqual([
          testCase.trajectoryId,
          testCase.split,
        ]);
      },
    );
  });

  it('has at least the 20 dev pairs a calibration needs', () => {
    expect(
      F1_JUDGE_CASES.filter((testCase) => testCase.split === 'dev').length,
    ).toBeGreaterThanOrEqual(20);
  });
});
