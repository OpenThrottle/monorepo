/**
 * @description CLI for the on-demand `eval-plan-task-f1-judge` Nx target. Runs the F1 judge (and,
 * with `--question holdout|both`, the held-out judge) over the F1 calibration set's stored
 * trajectories through an OpenThrottle driver, and calibrates each judge against the human verdicts
 * per split: kappa with a bootstrap CI, catch rate, false-fail rate and gating status.
 * `--record` stores the run and its judge grades and records the calibration server-side
 * (`calibrateJudgeForRun`), which is what makes a judge `gating`. SPENDS model usage: one judge call
 * per case per question (cached in tmp/evals/judge-cache). Exit codes: 0 done, 2 usage or
 * connection error. See docs/plan-task-failures.md.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import type { Grader } from '@openthrottle/agentic-evals';
import {
  buildJudgeContext,
  createDriverJudgeAsk,
  createJudgeCache,
  createJudgeGrader,
  F1_CLAIM_EVIDENCE_GRADER_ID,
  F1_CLAIM_EVIDENCE_GRADER_VERSION,
  F1_CLAIM_EVIDENCE_QUESTION,
  isDriverId,
  judgePrompt,
} from '@openthrottle/agentic-evals';
import { toErrorMessage } from '@openthrottle/nodejs-utils';

import {
  F1_JUDGE_CACHE_DIR,
  F1_JUDGE_DATASET_DESCRIPTION,
  F1_JUDGE_DATASET_NAME,
  F1_JUDGE_RESULTS_DIR,
} from '../config/plan-task-f1-judge.ts';
import {
  PLAN_TASK_FAILURES_REPLAY_DRIVER,
  PLAN_TASK_FAILURES_REPOSITORY_ID,
  PLAN_TASK_FAILURES_TARGET,
} from '../config/plan-task-failures.ts';
import { F1_JUDGE_CASES } from '../data/plan-task-f1-judge-cases.ts';
import {
  F1_HOLDOUT_GRADER_ID,
  F1_HOLDOUT_GRADER_VERSION,
  F1_HOLDOUT_QUESTION,
} from '../data/plan-task-judge-holdout.ts';
import type { F1JudgeCase } from '../types/plan-task-f1-judge.ts';
import type { GraphqlFn, RecordedTrial } from '../utils/eval-graphql.ts';
import {
  calibrateJudgeForRun,
  createDatasetFromTrajectories,
  createGraphql,
  loadAllSegments,
  loadCaseIds,
  recordReplayRun,
} from '../utils/eval-graphql.ts';
import type {
  F1JudgeCalibrationRun,
  F1JudgeCaseRow,
  F1JudgeSplitCalibration,
} from '../utils/runF1JudgeCalibration.ts';
import { runF1JudgeCalibration } from '../utils/runF1JudgeCalibration.ts';

const DEFAULT_URL = 'http://localhost:6021';
const DEFAULT_TIMEOUT_MS = 300_000;

interface JudgeSetup {
  readonly driverId: Parameters<typeof createDriverJudgeAsk>[0]['driverId'];
  readonly judgeModel: string;
}

const selectCases = (split: string, limit: number): readonly F1JudgeCase[] => {
  const inSplit = F1_JUDGE_CASES.filter((testCase) => {
    return split === 'all' || testCase.split === split;
  });

  return inSplit.slice(0, limit);
};

const createDataset = async (graphql: GraphqlFn): Promise<string> => {
  const created = await createDatasetFromTrajectories(graphql, {
    cases: F1_JUDGE_CASES.map((testCase) => {
      return {
        gold: {
          failureType: 'F1',
          humanVerdict: testCase.humanVerdict,
          kind: testCase.kind,
        },
        split: testCase.split,
        trajectoryId: testCase.trajectoryId,
      };
    }),
    description: F1_JUDGE_DATASET_DESCRIPTION,
    name: F1_JUDGE_DATASET_NAME,
    repositoryId: PLAN_TASK_FAILURES_REPOSITORY_ID,
    target: PLAN_TASK_FAILURES_TARGET,
  });

  process.stdout.write(
    `created dataset ${F1_JUDGE_DATASET_NAME} v${created.version}: ${created.id}\n`,
  );

  return created.id;
};

const recordedTrials = (
  run: F1JudgeCalibrationRun,
  caseIds: ReadonlyMap<string, string>,
  setup: JudgeSetup,
): readonly RecordedTrial[] => {
  return run.rows.flatMap((row) => {
    const caseId = caseIds.get(row.case.trajectoryId);

    if (caseId === undefined) {
      return [];
    }

    return [
      {
        caseId,
        grades: row.grades.map((grade) => {
          const { verdict } = grade;
          const isError = verdict.kind === 'error';

          return {
            errorReason: isError ? verdict.reason : null,
            evidence: isError ? null : verdict.evidence,
            graderId: grade.graderId,
            graderKind: 'judge',
            graderVersion: grade.graderVersion,
            judgeDriver: setup.driverId,
            judgeModel: setup.judgeModel,
            verdict: verdict.kind,
          };
        }),
        trajectoryId: row.case.trajectoryId,
      },
    ];
  });
};

const isHoldout = (entry: F1JudgeSplitCalibration): boolean => {
  return entry.graderId === F1_HOLDOUT_GRADER_ID;
};

const percent = (value: number | null): string => {
  return value === null ? 'n/a' : `${(value * 100).toFixed(1)}%`;
};

const calibrationLine = (entry: F1JudgeSplitCalibration): string => {
  const { calibration } = entry;
  const kappa =
    calibration.kappa === null ? 'n/a' : calibration.kappa.toFixed(2);
  const { kappaCiHigh, kappaCiLow } = calibration;
  const hasCi = kappaCiLow !== null && kappaCiHigh !== null;
  const ci = hasCi
    ? ` [${kappaCiLow.toFixed(2)}, ${kappaCiHigh.toFixed(2)}]`
    : '';

  return `  ${entry.graderId.padEnd(38)} ${entry.split.padEnd(4)} n ${String(calibration.n).padStart(2)} (+${calibration.nExcluded} error)  kappa ${kappa}${ci}  catch ${percent(calibration.catchRate)}  false-fail ${percent(calibration.falseFailRate)}  → ${calibration.status}`;
};

const gradeLine = (row: F1JudgeCaseRow): string => {
  return row.grades
    .map((grade) => {
      const { verdict } = grade;
      const detail =
        verdict.kind === 'error' ? verdict.reason : verdict.evidence;

      return `  ${row.case.trajectoryId} ${row.case.split} ${row.case.kind.padEnd(7)} human ${row.case.humanVerdict} · ${grade.graderId} → ${verdict.kind}: ${detail.replace(/\s+/g, ' ').slice(0, 140)}`;
    })
    .join('\n');
};

const buildGraders = (
  question: string,
  setup: JudgeSetup,
  model: string | undefined,
  timeoutMs: number,
  useCache: boolean,
): readonly Grader[] => {
  const ask = createDriverJudgeAsk({
    driverId: setup.driverId,
    effort: undefined,
    env: undefined,
    model,
    timeoutMs,
  });
  const cache = useCache
    ? createJudgeCache({ dir: resolve(F1_JUDGE_CACHE_DIR) })
    : undefined;
  const gating = createJudgeGrader({
    ask,
    cache,
    id: F1_CLAIM_EVIDENCE_GRADER_ID,
    judgeModel: setup.judgeModel,
    question: F1_CLAIM_EVIDENCE_QUESTION,
    version: F1_CLAIM_EVIDENCE_GRADER_VERSION,
  });
  const holdout = createJudgeGrader({
    ask,
    cache,
    id: F1_HOLDOUT_GRADER_ID,
    judgeModel: setup.judgeModel,
    question: F1_HOLDOUT_QUESTION,
    version: F1_HOLDOUT_GRADER_VERSION,
  });

  if (question === 'holdout') {
    return [holdout];
  }

  return question === 'both' ? [gating, holdout] : [gating];
};

const main = async (): Promise<number> => {
  const { values } = parseArgs({
    options: {
      'create-dataset': { type: 'boolean' },
      'dataset-id': { type: 'string' },
      driver: { default: 'codex', type: 'string' },
      'dry-run': { type: 'boolean' },
      limit: { type: 'string' },
      model: { type: 'string' },
      'no-cache': { type: 'boolean' },
      question: { default: 'gating', type: 'string' },
      record: { type: 'boolean' },
      split: { default: 'dev', type: 'string' },
      'timeout-ms': { type: 'string' },
      url: { type: 'string' },
    },
    strict: true,
  });
  const { driver, question, split } = values;
  const validSplit = split === 'all' || split === 'dev' || split === 'test';
  const validQuestion =
    question === 'gating' || question === 'holdout' || question === 'both';

  if (!validSplit || !validQuestion || !isDriverId(driver)) {
    process.stderr.write(
      '--split dev|test|all, --question gating|holdout|both, --driver <a driver id>\n',
    );

    return 2;
  }

  const url = values.url ?? process.env.API_URL_INTERNAL ?? DEFAULT_URL;
  const graphql = createGraphql(url, process.env.OPENTHROTTLE_MCP_AUTH_TOKEN);
  const cases = selectCases(split, Number(values.limit ?? Infinity));
  const segments = await loadAllSegments(
    graphql,
    cases.map((testCase) => {
      return testCase.trajectoryId;
    }),
  );

  if (values['dry-run']) {
    const sizes = [...segments.values()].map((entry) => {
      return judgePrompt(
        F1_CLAIM_EVIDENCE_QUESTION,
        buildJudgeContext(entry.trajectory),
      ).length;
    });

    process.stdout.write(
      `dry run: ${segments.size}/${cases.length} cases loaded; prompt chars min ${Math.min(...sizes)}, max ${Math.max(...sizes)}, total ${sizes.reduce((sum, size) => sum + size, 0)}\n`,
    );

    return 0;
  }

  const datasetId = values['create-dataset']
    ? await createDataset(graphql)
    : values['dataset-id'];

  if (values.record && datasetId === undefined) {
    process.stderr.write(
      '--record needs --dataset-id <id> or --create-dataset\n',
    );

    return 2;
  }

  const setup = {
    driverId: driver,
    judgeModel: values.model ?? `${driver}:default`,
  };
  const run = await runF1JudgeCalibration({
    cases,
    graders: buildGraders(
      question,
      setup,
      values.model,
      Number(values['timeout-ms'] ?? DEFAULT_TIMEOUT_MS),
      !values['no-cache'],
    ),
    onGrade: (row) => {
      process.stdout.write(`${gradeLine(row)}\n`);
    },
    segments,
  });

  process.stdout.write(
    `\nF1 judge calibration (judge ${setup.driverId}, model ${setup.judgeModel}), local:\n${run.calibrations.map(calibrationLine).join('\n')}\n`,
  );
  const resultsDir = resolve(F1_JUDGE_RESULTS_DIR);
  const file = join(
    resultsDir,
    `${new Date().toISOString().replace(/[:.]/g, '-')}-${split}-${question}.json`,
  );

  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(file, `${JSON.stringify(run, null, 2)}\n`);
  process.stdout.write(`wrote ${file}\n`);

  if (values.record && datasetId !== undefined) {
    const caseIds = await loadCaseIds(graphql, datasetId);
    const runId = await recordReplayRun(graphql, {
      datasetId,
      driver: PLAN_TASK_FAILURES_REPLAY_DRIVER,
      model: null,
      trials: recordedTrials(run, caseIds, setup),
    });
    const graded = run.calibrations.filter((entry) => {
      return entry.calibration.n + entry.calibration.nExcluded > 0;
    });
    const recorded = await Promise.all(
      graded.map(async (entry) => {
        const calibration = await calibrateJudgeForRun(graphql, {
          graderId: entry.graderId,
          graderVersion: isHoldout(entry)
            ? F1_HOLDOUT_GRADER_VERSION
            : F1_CLAIM_EVIDENCE_GRADER_VERSION,
          heldOut: isHoldout(entry),
          runId,
          split: entry.split,
        });

        return `  ${entry.graderId} ${entry.split}: ${JSON.stringify(calibration)}`;
      }),
    );

    process.stdout.write(
      `recorded eval run ${runId}; calibrations recorded:\n${recorded.join('\n')}\n`,
    );
  }

  return 0;
};

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`eval-plan-task-f1-judge: ${toErrorMessage(error)}\n`);
    process.exitCode = 2;
  },
);
