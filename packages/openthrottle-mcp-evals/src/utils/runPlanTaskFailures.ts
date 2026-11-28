/**
 * @description Replays stored plan-task trajectories through the plan-task code graders on the eval
 * core. The system under test already ran: each case's iteration returns its recorded trajectory, so
 * the run spends nothing and launches no CLI. Besides the core report (pass rate, bootstrap CI,
 * detection floor), it scores each grader against the human verdicts the cases carry.
 */

import type {
  EvalCase,
  EvalDataset,
  EvalGrade,
  EvalReport,
  EvalRunConfig,
  EvalTrial,
  LabelPair,
} from '@openthrottle/agentic-evals';
import {
  buildEvalReport,
  catchRate,
  cohensKappa,
  createPlanTaskCodeGraders,
  falseFailRate,
  noopWorkspaceFactory,
  planTaskGraderFailureType,
  runEval,
} from '@openthrottle/agentic-evals';

import type { PlanTaskFailureCase } from '../types/plan-task-failures.ts';
import type { LoadedSegments } from './eval-graphql.ts';

/**
 * @description How one grader, or all of them together, agrees with the human verdicts. A grader is
 * scored on the cases of its own failure type (its fails and their contrast passes); `overall` is
 * the trial verdict, any grader failing, against every case.
 * @public
 */
export interface GraderAgreement {
  readonly cases: number;
  readonly catchRate: number | null;
  readonly falseFailRate: number | null;
  readonly kappa: number | null;
  readonly label: string;
}

/**
 * @description One case's outcome: the human verdict and each grader's verdict and evidence.
 * @public
 */
export interface PlanTaskFailureCaseRow {
  readonly case: PlanTaskFailureCase;
  readonly grades: readonly EvalGrade[];
  readonly verdict: 'error' | 'fail' | 'pass';
}

/**
 * @description The replay's report.
 * @public
 */
export interface PlanTaskFailuresRun {
  readonly agreement: readonly GraderAgreement[];
  readonly report: EvalReport;
  readonly rows: readonly PlanTaskFailureCaseRow[];
  readonly trials: readonly EvalTrial[];
}

/**
 * @description Inputs of {@link runPlanTaskFailures}. `caseIdOf` names each case on the eval core:
 * the stored dataset's case id when the run is recorded, the trajectory id otherwise.
 * @public
 */
export interface RunPlanTaskFailuresOptions {
  readonly caseIdOf: (testCase: PlanTaskFailureCase) => string;
  readonly cases: readonly PlanTaskFailureCase[];
  readonly segments: ReadonlyMap<string, LoadedSegments>;
}

const REPLAY_CONFIG: EvalRunConfig = {
  attempts: 1,
  authMode: 'api_key',
  budget: { maxTokens: null },
  concurrency: 4,
  // Replay launches no driver; the config only has to name one the core knows.
  driverId: 'claude',
  effort: undefined,
  model: undefined,
};

const toEvalCase = (testCase: PlanTaskFailureCase, id: string): EvalCase => {
  return {
    gold: {
      expected: 'pass',
      failureType: testCase.failureType,
      humanVerdict: testCase.humanVerdict,
    },
    id,
    input: { cwdSetup: { files: [] }, prompt: testCase.trajectoryId },
    split: testCase.split,
  };
};

const verdictOf = (
  grades: readonly EvalGrade[],
): PlanTaskFailureCaseRow['verdict'] => {
  if (
    grades.some((grade) => {
      return grade.verdict.kind === 'error';
    })
  ) {
    return 'error';
  }

  const failed = grades.some((grade) => {
    return grade.verdict.kind === 'fail';
  });

  return failed ? 'fail' : 'pass';
};

const agreementOf = (
  label: string,
  pairs: readonly LabelPair[],
): GraderAgreement => {
  return {
    cases: pairs.length,
    catchRate: catchRate(pairs),
    falseFailRate: falseFailRate(pairs),
    kappa: cohensKappa(pairs),
    label,
  };
};

const graderAgreement = (
  graderId: string,
  rows: readonly PlanTaskFailureCaseRow[],
): GraderAgreement => {
  const failureType = planTaskGraderFailureType(graderId);
  const pairs = rows.flatMap((row) => {
    const grade = row.grades.find((entry) => {
      return entry.graderId === graderId;
    });

    if (
      row.case.failureType !== failureType ||
      grade === undefined ||
      grade.verdict.kind === 'error'
    ) {
      return [];
    }

    return [{ human: row.case.humanVerdict, judge: grade.verdict.kind }];
  });

  return agreementOf(`${graderId} (${failureType ?? '?'})`, pairs);
};

const overallAgreement = (
  rows: readonly PlanTaskFailureCaseRow[],
): GraderAgreement => {
  const pairs = rows.flatMap((row) => {
    if (row.verdict === 'error') {
      return [];
    }

    return [{ human: row.case.humanVerdict, judge: row.verdict }];
  });

  return agreementOf('overall (any code grader fails)', pairs);
};

/**
 * @description Grades every case's recorded trajectory and builds the report. A case whose
 * trajectory did not load becomes an `errored` trial, excluded from the pass rate.
 * @public
 */
export const runPlanTaskFailures = async (
  options: RunPlanTaskFailuresOptions,
): Promise<PlanTaskFailuresRun> => {
  const { caseIdOf, cases, segments } = options;
  const byCaseId = new Map(
    cases.map((testCase) => {
      return [caseIdOf(testCase), testCase];
    }),
  );
  const dataset: EvalDataset = {
    cases: cases.map((testCase) => {
      return toEvalCase(testCase, caseIdOf(testCase));
    }),
    id: 'plan-task-failures',
    name: 'plan-task-failures',
    version: 1,
  };
  const segmentsOf = (evalCase: EvalCase): LoadedSegments | undefined => {
    const testCase = byCaseId.get(evalCase.id);

    return testCase === undefined
      ? undefined
      : segments.get(testCase.trajectoryId);
  };
  const graders = createPlanTaskCodeGraders({
    priorSegments: (_trial, evalCase) => {
      return segmentsOf(evalCase)?.priorSegments ?? [];
    },
  });
  const run = await runEval({
    config: REPLAY_CONFIG,
    dataset,
    graders,
    runIteration: (input) => {
      const loaded = segmentsOf(input.evalCase);

      if (loaded === undefined) {
        return Promise.reject(
          new Error(`trajectory ${input.evalCase.input.prompt} did not load`),
        );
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
  const rows = cases.flatMap((testCase) => {
    const caseId = caseIdOf(testCase);
    const trial = run.trials.find((entry) => {
      return entry.caseId === caseId;
    });

    if (trial === undefined || trial.status !== 'completed') {
      return [];
    }

    const grades = run.grades.filter((grade) => {
      return grade.caseId === caseId;
    });

    return [{ case: testCase, grades, verdict: verdictOf(grades) }];
  });
  const report = buildEvalReport({
    calibrations: [],
    cases: dataset.cases.map((evalCase) => {
      return { caseId: evalCase.id, split: evalCase.split };
    }),
    k: 1,
    trials: run.trials.map((trial) => {
      return {
        attempt: trial.attempt,
        caseId: trial.caseId,
        costUsd: null,
        grades: run.grades
          .filter((grade) => {
            return grade.caseId === trial.caseId;
          })
          .map((grade) => {
            return {
              graderId: grade.graderId,
              graderKind: 'code',
              graderVersion: grade.graderVersion,
              judgeModel: null,
              judgeModelVersion: null,
              verdict: grade.verdict.kind,
            };
          }),
        status: trial.status,
      };
    }),
  });

  return {
    agreement: [
      ...graders.map((grader) => {
        return graderAgreement(grader.id, rows);
      }),
      overallAgreement(rows),
    ],
    report,
    rows,
    trials: run.trials,
  };
};
