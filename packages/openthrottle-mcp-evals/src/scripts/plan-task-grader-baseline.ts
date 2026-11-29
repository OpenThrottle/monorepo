/**
 * @description CLI for the on-demand `eval-plan-task-grader-baseline` Nx target. Loads every
 * trajectory one rater labelled (and the earlier segments of its plan run) from a live
 * openthrottle-server, runs the plan-task code graders over them, and prints each grader's TP, FP,
 * FN, precision and recall against the human verdicts and failure types. Spends no tokens and
 * writes nothing to the server. Exit codes: 0 done, 2 usage or connection error. See
 * docs/plan-task-failures.md.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import { PLAN_TASK_LABEL_RATER } from '../config/plan-task-failures.ts';
import type {
  GraderScore,
  LabelledTrajectory,
} from '../types/plan-task-grader-baseline.ts';
import { createGraphql } from '../utils/eval-graphql.ts';
import { loadHumanLabels } from '../utils/loadHumanLabels.ts';
import {
  gradeLabels,
  scoreGraders,
} from '../utils/plan-task-grader-baseline.ts';
import { withThrottleRetry } from '../utils/withThrottleRetry.ts';

const RESULTS_DIR = resolve('tmp/evals/plan-task-grader-baseline');
const DEFAULT_URL = 'http://localhost:6021';
// The server blocks a throttled caller for its 60s window, so the retries must span more than that.
const THROTTLE_RETRY = { attempts: 12, delayMs: 10_000 };

const percent = (value: number | null): string => {
  return value === null ? 'n/a' : `${(value * 100).toFixed(1)}%`;
};

const scoreLines = (score: GraderScore): readonly string[] => {
  const tp = score.truePositiveIds.length;
  const onPass = score.falsePositiveOnPassIds.length;
  const onOther = score.falsePositiveOnOtherFailIds.length;
  const fn = score.falseNegativeIds.length;

  return [
    `${score.graderId} v${score.graderVersion} (${score.failureType})`,
    `  TP ${tp}  FP ${onPass + onOther} (${onPass} on a pass, ${onOther} on another fail)  FN ${fn}  precision ${percent(score.precision)} (${tp}/${tp + onPass + onOther})  recall ${percent(score.recall)} (${tp}/${tp + fn})`,
    `  FP on pass: ${score.falsePositiveOnPassIds.join(' ') || 'none'}`,
    `  FP on another fail: ${score.falsePositiveOnOtherFailIds.join(' ') || 'none'}`,
    `  FN: ${score.falseNegativeIds.join(' ') || 'none'}`,
  ];
};

const labelLines = (
  labels: readonly LabelledTrajectory[],
): readonly string[] => {
  const byKind = Map.groupBy(labels, (label) => {
    return `${label.verdict} ${label.failureType ?? '(no failure type)'}`;
  });

  return [...byKind]
    .toSorted(([left], [right]) => {
      return left.localeCompare(right);
    })
    .map(([kind, rows]) => {
      return `  ${String(rows.length).padStart(4)}  ${kind}`;
    });
};

const main = async (): Promise<number> => {
  const { values } = parseArgs({
    options: {
      'labelled-since': { type: 'string' },
      'labelled-until': { type: 'string' },
      rater: { default: PLAN_TASK_LABEL_RATER, type: 'string' },
      url: { type: 'string' },
    },
    strict: true,
  });
  const labelledSince = values['labelled-since'];
  const labelledUntil = values['labelled-until'];
  const rater = values.rater;
  const hasBadTime = [labelledSince, labelledUntil].some((time) => {
    return time !== undefined && Number.isNaN(Date.parse(time));
  });

  if (hasBadTime) {
    process.stderr.write(
      '--labelled-since and --labelled-until must be ISO dates or times\n',
    );

    return 2;
  }

  const url = values.url ?? process.env.API_URL_INTERNAL ?? DEFAULT_URL;
  const graphql = withThrottleRetry(
    createGraphql(url, process.env.OPENTHROTTLE_MCP_AUTH_TOKEN),
    THROTTLE_RETRY,
  );
  const labels = await loadHumanLabels(graphql, {
    labelledSince,
    labelledUntil,
    rater,
  });

  if (labels.length === 0) {
    process.stderr.write(`no labels by rater ${rater}\n`);

    return 2;
  }

  const { graded, unloadedIds } = await gradeLabels(graphql, labels);
  const scores = scoreGraders(graded);
  const writtenTimes = labels
    .map((label) => {
      return label.updatedAt;
    })
    .toSorted();
  const oldestLabel = writtenTimes[0];
  const newestLabel = writtenTimes.at(-1);
  const lines = [
    `plan-task code graders against ${rater}'s labels: ${labels.length} labelled, ${graded.length} graded, ${unloadedIds.length} did not load`,
    `labels written ${oldestLabel ?? 'n/a'} to ${newestLabel ?? 'n/a'} (--labelled-since and --labelled-until replay a window)`,
    ...labelLines(labels),
    '',
    ...scores.flatMap(scoreLines),
  ];

  process.stdout.write(`${lines.join('\n')}\n`);
  mkdirSync(RESULTS_DIR, { recursive: true });
  const file = join(
    RESULTS_DIR,
    `${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
  );
  writeFileSync(
    file,
    `${JSON.stringify({ graded, newestLabel, oldestLabel, rater, scores, unloadedIds }, null, 2)}\n`,
  );
  process.stdout.write(`\nwrote ${file}\n`);

  return 0;
};

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(
      `eval-plan-task-grader-baseline: ${toErrorMessage(error)}\n`,
    );
    process.exitCode = 2;
  },
);
