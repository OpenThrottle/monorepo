/**
 * @description CLI for the on-demand `eval-plan-task-failures` Nx target. Loads each case's recorded
 * trajectory (and the earlier segments of its plan run) from a live openthrottle-server, replays them
 * through the plan-task code graders, and prints the pass rate with its bootstrap CI, the detection
 * floor, and each grader's agreement with the human verdicts. `--create-dataset` stores the cases
 * as an eval dataset; `--record --dataset-id <id>` stores the run, its trials and grades against it,
 * so /evals shows it. Spends no tokens. Exit codes: 0 done, 2 usage or connection error. See
 * docs/plan-task-failures.md.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import {
  PLAN_TASK_FAILURES_DATASET_DESCRIPTION,
  PLAN_TASK_FAILURES_DATASET_NAME,
  PLAN_TASK_FAILURES_REPLAY_DRIVER,
  PLAN_TASK_FAILURES_REPOSITORY_ID,
  PLAN_TASK_FAILURES_TARGET,
} from '../config/plan-task-failures.ts';
import { PLAN_TASK_FAILURE_CASES } from '../data/plan-task-failure-cases.ts';
import type { PlanTaskFailureCase } from '../types/plan-task-failures.ts';
import type {
  GraphqlFn,
  RecordedGrade,
  RecordedTrial,
} from '../utils/eval-graphql.ts';
import {
  createDatasetFromTrajectories,
  createGraphql,
  loadAllSegments,
  loadCaseIds,
  recordReplayRun,
} from '../utils/eval-graphql.ts';
import type {
  GraderAgreement,
  PlanTaskFailuresRun,
} from '../utils/runPlanTaskFailures.ts';
import { runPlanTaskFailures } from '../utils/runPlanTaskFailures.ts';

const RESULTS_DIR = resolve('tmp/evals/plan-task-failures');
const DEFAULT_URL = 'http://localhost:6021';

const createDataset = async (graphql: GraphqlFn): Promise<string> => {
  const created = await createDatasetFromTrajectories(graphql, {
    cases: PLAN_TASK_FAILURE_CASES.map((testCase) => {
      return {
        gold: {
          expected: 'pass',
          failureType: testCase.failureType,
          humanVerdict: testCase.humanVerdict,
        },
        split: testCase.split,
        trajectoryId: testCase.trajectoryId,
      };
    }),
    description: PLAN_TASK_FAILURES_DATASET_DESCRIPTION,
    name: PLAN_TASK_FAILURES_DATASET_NAME,
    repositoryId: PLAN_TASK_FAILURES_REPOSITORY_ID,
    target: PLAN_TASK_FAILURES_TARGET,
  });

  process.stdout.write(
    `created dataset ${PLAN_TASK_FAILURES_DATASET_NAME} v${created.version}: ${created.id}\n`,
  );

  return created.id;
};

const recordedTrials = (
  run: PlanTaskFailuresRun,
  caseIds: ReadonlyMap<string, string>,
): readonly RecordedTrial[] => {
  return run.rows.flatMap((row) => {
    const caseId = caseIds.get(row.case.trajectoryId);

    if (caseId === undefined) {
      return [];
    }

    const grades = row.grades.map((grade): RecordedGrade => {
      const { verdict } = grade;
      const isError = verdict.kind === 'error';

      return {
        errorReason: isError ? verdict.reason : null,
        evidence: isError ? null : verdict.evidence,
        graderId: grade.graderId,
        graderKind: 'code',
        graderVersion: grade.graderVersion,
        judgeDriver: null,
        judgeModel: null,
        verdict: verdict.kind,
      };
    });

    return [{ caseId, grades, trajectoryId: row.case.trajectoryId }];
  });
};

const percent = (value: number | null): string => {
  return value === null ? 'n/a' : `${(value * 100).toFixed(1)}%`;
};

const agreementLine = (agreement: GraderAgreement): string => {
  const kappa = agreement.kappa === null ? 'n/a' : agreement.kappa.toFixed(2);

  return `  ${agreement.label.padEnd(44)} cases ${String(agreement.cases).padStart(2)}  catch ${percent(agreement.catchRate).padStart(6)}  false-fail ${percent(agreement.falseFailRate).padStart(6)}  kappa ${kappa}`;
};

const printRun = (run: PlanTaskFailuresRun, split: string): void => {
  const { numbers } = run.report;
  const ci = numbers.passRateCi;
  const ciText =
    ci === null ? 'n/a' : `${percent(ci.lower)}–${percent(ci.upper)}`;
  const lines = [
    `plan-task failures replay, split ${split}: ${numbers.trialsCounted} graded, ${numbers.trialsExcluded} excluded`,
    `  pass rate ${percent(numbers.passRate)} (${numbers.trialsPassed}/${numbers.trialsCounted}), bootstrap 95% CI ${ciText}`,
    `  detection floor ±${percent(numbers.detectionFloor)} over ${numbers.casesCounted} cases`,
    '',
    'grader agreement with the human verdicts:',
    ...run.agreement.map(agreementLine),
    '',
    'cases:',
    ...run.rows.map((row) => {
      const fired = row.grades
        .filter((grade) => {
          return grade.verdict.kind === 'fail';
        })
        .map((grade) => {
          return grade.graderId;
        });

      return `  ${row.case.trajectoryId} ${row.case.failureType.padEnd(3)} human ${row.case.humanVerdict} → graders ${row.verdict}${fired.length > 0 ? ` (${fired.join(', ')})` : ''}`;
    }),
  ];

  process.stdout.write(`${lines.join('\n')}\n`);
};

const selectCases = (split: string): readonly PlanTaskFailureCase[] => {
  return split === 'all'
    ? PLAN_TASK_FAILURE_CASES
    : PLAN_TASK_FAILURE_CASES.filter((testCase) => testCase.split === split);
};

const main = async (): Promise<number> => {
  const { values } = parseArgs({
    options: {
      'create-dataset': { type: 'boolean' },
      'dataset-id': { type: 'string' },
      record: { type: 'boolean' },
      split: { default: 'test', type: 'string' },
      url: { type: 'string' },
    },
    strict: true,
  });
  const split = values.split;

  if (split !== 'all' && split !== 'dev' && split !== 'test') {
    process.stderr.write('--split must be dev, test or all\n');

    return 2;
  }

  const url = values.url ?? process.env.API_URL_INTERNAL ?? DEFAULT_URL;
  const graphql = createGraphql(url, process.env.OPENTHROTTLE_MCP_AUTH_TOKEN);
  const datasetId = values['create-dataset']
    ? await createDataset(graphql)
    : values['dataset-id'];

  if (values.record && datasetId === undefined) {
    process.stderr.write(
      '--record needs --dataset-id <id> or --create-dataset\n',
    );

    return 2;
  }

  const cases = selectCases(split);
  const segments = await loadAllSegments(
    graphql,
    cases.map((testCase) => {
      return testCase.trajectoryId;
    }),
  );
  const caseIds = await loadCaseIds(graphql, datasetId);
  const run = await runPlanTaskFailures({
    caseIdOf: (testCase) => {
      return caseIds.get(testCase.trajectoryId) ?? testCase.trajectoryId;
    },
    cases,
    segments,
  });

  printRun(run, split);
  mkdirSync(RESULTS_DIR, { recursive: true });
  const file = join(
    RESULTS_DIR,
    `${new Date().toISOString().replace(/[:.]/g, '-')}-${split}.json`,
  );
  writeFileSync(
    file,
    `${JSON.stringify({ agreement: run.agreement, numbers: run.report.numbers, rows: run.rows }, null, 2)}\n`,
  );
  process.stdout.write(`\nwrote ${file}\n`);

  if (values.record && datasetId !== undefined) {
    const runId = await recordReplayRun(graphql, {
      datasetId,
      driver: PLAN_TASK_FAILURES_REPLAY_DRIVER,
      model: null,
      trials: recordedTrials(run, caseIds),
    });

    process.stdout.write(
      `recorded eval run ${runId} on dataset ${datasetId}\n`,
    );
  }

  return 0;
};

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`eval-plan-task-failures: ${toErrorMessage(error)}\n`);
    process.exitCode = 2;
  },
);
