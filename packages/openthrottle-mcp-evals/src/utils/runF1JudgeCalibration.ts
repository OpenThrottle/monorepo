/**
 * @description Runs judge graders over the F1 calibration set's stored trajectories and calibrates
 * each against the human verdicts, per split. The trajectories already ran, so each case's iteration
 * returns its recorded trajectory; only the judges call a model. Runs one judge call at a time,
 * because the default judge is a subscription CLI.
 */

import type {
  EvalCase,
  EvalGrade,
  EvalRunConfig,
  Grader,
  JudgeCalibration,
} from '@openthrottle/agentic-evals';
import {
  calibrateJudge,
  noopWorkspaceFactory,
  runEval,
} from '@openthrottle/agentic-evals';

import type { F1JudgeCase } from '../types/plan-task-f1-judge.ts';
import type { LoadedSegments } from './eval-graphql.ts';

/**
 * @description One grader's calibration on one split.
 * @public
 */
export interface F1JudgeSplitCalibration {
  readonly calibration: JudgeCalibration;
  readonly graderId: string;
  readonly split: 'dev' | 'test';
}

/**
 * @description One case's grades.
 * @public
 */
export interface F1JudgeCaseRow {
  readonly case: F1JudgeCase;
  readonly grades: readonly EvalGrade[];
}

/**
 * @description The calibration run's outcome.
 * @public
 */
export interface F1JudgeCalibrationRun {
  readonly calibrations: readonly F1JudgeSplitCalibration[];
  readonly rows: readonly F1JudgeCaseRow[];
}

/**
 * @description Inputs of {@link runF1JudgeCalibration}. Calibration uses the ADR thresholds: a
 * split with fewer than 20 usable pairs reads `insufficient`. `onGrade` sees each grade as it lands.
 * @public
 */
export interface RunF1JudgeCalibrationOptions {
  readonly cases: readonly F1JudgeCase[];
  readonly graders: readonly Grader[];
  readonly onGrade: ((row: F1JudgeCaseRow) => void) | undefined;
  readonly segments: ReadonlyMap<string, LoadedSegments>;
}

const REPLAY_CONFIG: EvalRunConfig = {
  attempts: 1,
  authMode: 'subscription',
  budget: { maxTokens: null },
  concurrency: 1,
  // Replay launches no driver for the trial itself; only the judges call a model.
  driverId: 'claude',
  effort: undefined,
  model: undefined,
};

const toEvalCase = (testCase: F1JudgeCase): EvalCase => {
  return {
    gold: { humanVerdict: testCase.humanVerdict, kind: testCase.kind },
    id: testCase.trajectoryId,
    input: { cwdSetup: { files: [] }, prompt: testCase.trajectoryId },
    split: testCase.split,
  };
};

const calibrationOf = (
  graderId: string,
  split: 'dev' | 'test',
  rows: readonly F1JudgeCaseRow[],
): F1JudgeSplitCalibration => {
  const pairs = rows.flatMap((row) => {
    const grade = row.grades.find((entry) => {
      return entry.graderId === graderId;
    });

    if (row.case.split !== split || grade === undefined) {
      return [];
    }

    return [
      {
        human: row.case.humanVerdict,
        judge: grade.verdict,
        subjectId: row.case.trajectoryId,
      },
    ];
  });

  return { calibration: calibrateJudge({ pairs }), graderId, split };
};

/**
 * @description Grades every loaded case with every judge and calibrates each judge per split.
 * @public
 */
export const runF1JudgeCalibration = async (
  options: RunF1JudgeCalibrationOptions,
): Promise<F1JudgeCalibrationRun> => {
  const { cases, graders, onGrade, segments } = options;
  const loadedCases = cases.filter((testCase) => {
    return segments.has(testCase.trajectoryId);
  });
  const byId = new Map(
    loadedCases.map((testCase) => {
      return [testCase.trajectoryId, testCase];
    }),
  );
  const run = await runEval({
    config: REPLAY_CONFIG,
    dataset: {
      cases: loadedCases.map(toEvalCase),
      id: 'plan-task-f1-judge',
      name: 'plan-task-f1-judge',
      version: 1,
    },
    graders: graders.map((grader) => {
      return {
        ...grader,
        grade: async (trial, evalCase) => {
          const verdict = await grader.grade(trial, evalCase);
          const testCase = byId.get(evalCase.id);

          if (testCase !== undefined) {
            onGrade?.({
              case: testCase,
              grades: [
                {
                  attempt: 1,
                  caseId: evalCase.id,
                  costUsd: null,
                  graderId: grader.id,
                  graderVersion: grader.version,
                  verdict,
                },
              ],
            });
          }

          return verdict;
        },
      };
    }),
    runIteration: (input) => {
      const loaded = segments.get(input.evalCase.id);

      if (loaded === undefined) {
        return Promise.reject(new Error(`${input.evalCase.id} did not load`));
      }

      return Promise.resolve({
        durationMs: 0,
        finalText: '',
        kind: 'trajectory',
        trajectory: loaded.trajectory,
      });
    },
    workspace: noopWorkspaceFactory,
  });
  const rows = loadedCases.map((testCase) => {
    return {
      case: testCase,
      grades: run.grades.filter((grade) => {
        return grade.caseId === testCase.trajectoryId;
      }),
    };
  });
  const splits: readonly ('dev' | 'test')[] = ['dev', 'test'];

  return {
    calibrations: graders.flatMap((grader) => {
      return splits.map((split) => {
        return calibrationOf(grader.id, split, rows);
      });
    }),
    rows,
  };
};
