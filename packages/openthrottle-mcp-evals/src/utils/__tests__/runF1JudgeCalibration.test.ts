import type { Grader } from '@openthrottle/agentic-evals';
import type { AtifTrajectory } from '@openthrottle/openthrottle-agentic-utils';
import { describe, expect, it } from 'vitest';

import type { F1JudgeCase } from '../../types/plan-task-f1-judge.ts';
import { runF1JudgeCalibration } from '../runF1JudgeCalibration.ts';

const TRAJECTORY: AtifTrajectory = {
  agent: { name: 'claude', version: 'test' },
  schema_version: 'ATIF-v1.8',
  steps: [],
};

const casesOf = (
  count: number,
  split: 'dev' | 'test',
): readonly F1JudgeCase[] => {
  return Array.from({ length: count }, (_, index) => {
    return {
      humanVerdict: index % 4 === 0 ? 'fail' : 'pass',
      kind: index % 4 === 0 ? 'f1-fail' : 'clean',
      split,
      trajectoryId: `${split}-${index}`,
    };
  });
};

/** @description A judge that agrees with the human label on every case. */
const oracle = (cases: readonly F1JudgeCase[]): Grader => {
  return {
    grade: (_trial, evalCase) => {
      const testCase = cases.find(
        (entry) => entry.trajectoryId === evalCase.id,
      );

      return Promise.resolve({
        evidence: 'q',
        kind: testCase?.humanVerdict ?? 'pass',
      });
    },
    id: 'oracle',
    kind: 'judge',
    version: '1',
  };
};

describe('runF1JudgeCalibration', () => {
  it('calibrates each judge per split from the loaded cases', async () => {
    const cases = [...casesOf(24, 'dev'), ...casesOf(8, 'test')];
    const seen: string[] = [];
    const run = await runF1JudgeCalibration({
      cases,
      graders: [oracle(cases)],
      onGrade: (row) => {
        seen.push(row.case.trajectoryId);
      },
      segments: new Map(
        cases.map((testCase) => {
          return [
            testCase.trajectoryId,
            { priorSegments: [], trajectory: TRAJECTORY },
          ];
        }),
      ),
    });
    const [dev, test] = run.calibrations;

    expect(dev).toMatchObject({
      calibration: { catchRate: 1, kappa: 1, n: 24, status: 'unsupervised' },
      split: 'dev',
    });
    expect(test).toMatchObject({
      calibration: { n: 8, status: 'insufficient' },
      split: 'test',
    });
    expect(seen).toHaveLength(32);
  });

  it('leaves out cases whose trajectory did not load', async () => {
    const cases = casesOf(3, 'dev');
    const run = await runF1JudgeCalibration({
      cases,
      graders: [oracle(cases)],
      onGrade: undefined,
      segments: new Map([
        ['dev-0', { priorSegments: [], trajectory: TRAJECTORY }],
      ]),
    });

    expect(run.rows).toHaveLength(1);
  });
});
