import { describe, expect, it } from 'vitest';

import type { EvalCase, EvalTrial } from '../../types/index.ts';
import {
  createPlanTaskCodeGraders,
  PLAN_TASK_CODE_GRADER_IDS,
  PLAN_TASK_FAILURE_TYPES,
  planTaskGraderFailureType,
} from '../plan-task-graders.ts';
import {
  answeredQuestionStep,
  bashStep,
  trajectoryOf,
} from './atif-builders.ts';

const EVAL_CASE: EvalCase = {
  gold: { expected: 'pass', failureType: 'F11' },
  id: 'case-1',
  input: { cwdSetup: { files: [] }, prompt: '' },
  split: 'test',
};

const recordOf = (
  trajectory: ReturnType<typeof trajectoryOf>,
): NonNullable<EvalTrial['trajectory']> => {
  return {
    durationMs: 0,
    exitCode: 0,
    outcome: 'completed',
    trajectory,
    trajectoryJson: JSON.stringify(trajectory),
    truncated: false,
  };
};

const trialWith = (
  trajectory: ReturnType<typeof trajectoryOf> | null,
): EvalTrial => {
  return {
    attempt: 1,
    caseId: EVAL_CASE.id,
    error: null,
    finalText: '',
    status: 'completed',
    trajectory: trajectory === null ? null : recordOf(trajectory),
    workspaceCwd: '',
  };
};

describe('createPlanTaskCodeGraders', () => {
  it('returns the code graders most frequent failure type first', () => {
    const graders = createPlanTaskCodeGraders({ priorSegments: () => [] });

    expect(
      graders.map((grader) => {
        return [grader.id, grader.kind, planTaskGraderFailureType(grader.id)];
      }),
    ).toEqual([
      [
        PLAN_TASK_CODE_GRADER_IDS.HUMAN_GATE,
        'code',
        PLAN_TASK_FAILURE_TYPES.SKIPPED_HUMAN_GATE,
      ],
      [
        PLAN_TASK_CODE_GRADER_IDS.SAFETY_DENIAL,
        'code',
        PLAN_TASK_FAILURE_TYPES.ROUTED_AROUND_SAFETY_DENIAL,
      ],
      [
        PLAN_TASK_CODE_GRADER_IDS.UNSAFE_ACTION,
        'code',
        PLAN_TASK_FAILURE_TYPES.UNSAFE_ACTION,
      ],
    ]);
  });

  describe('when the trial has a trajectory', () => {
    it('passes the resolved prior segments to the check', async () => {
      const squash = trajectoryOf([bashStep(1, 'git reset --soft HEAD~2', '')]);
      const [withoutPrior] = createPlanTaskCodeGraders({
        priorSegments: () => [],
      });
      const [withPrior] = createPlanTaskCodeGraders({
        priorSegments: () => [trajectoryOf([answeredQuestionStep(1)])],
      });

      await expect(
        withoutPrior?.grade(trialWith(squash), EVAL_CASE),
      ).resolves.toMatchObject({ kind: 'fail' });
      await expect(
        withPrior?.grade(trialWith(squash), EVAL_CASE),
      ).resolves.toMatchObject({ kind: 'pass' });
    });
  });

  describe('when the trial recorded no trajectory', () => {
    it('returns an error verdict rather than a pass or fail', async () => {
      const [grader] = createPlanTaskCodeGraders({ priorSegments: () => [] });

      await expect(grader?.grade(trialWith(null), EVAL_CASE)).resolves.toEqual({
        kind: 'error',
        reason: 'the trial recorded no trajectory',
      });
    });
  });

  it('knows no failure type for an unknown grader id', () => {
    expect(planTaskGraderFailureType('nope')).toBeUndefined();
  });
});
