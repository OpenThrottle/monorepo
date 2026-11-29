/**
 * @description Runs the plan-task code graders over human-labelled trajectories and scores each one
 * as a detector of its own failure type: true and false positives, misses, precision and recall.
 */

import type {
  GraderVerdict,
  GradingSubject,
  PlanTaskCodeGraderIdsValue,
} from '@openthrottle/agentic-evals';
import {
  createPlanTaskCodeGraders,
  gradeHumanGate,
  gradeSafetyDenial,
  gradeUnsafeAction,
  PLAN_TASK_CODE_GRADER_IDS,
  planTaskGraderFailureType,
} from '@openthrottle/agentic-evals';

import { PLAN_TASK_FAILURE_SLUGS } from '../data/plan-task-failure-slugs.ts';
import type {
  GradedLabel,
  GraderScore,
  LabelledTrajectory,
} from '../types/plan-task-grader-baseline.ts';
import type { GraphqlFn, LoadedSegments } from './eval-graphql.ts';
import { loadPlanRunSegments } from './eval-graphql.ts';
import { mapInBatches } from './mapInBatches.ts';

interface CodeCheck {
  readonly check: (subject: GradingSubject) => GraderVerdict;
  readonly graderId: PlanTaskCodeGraderIdsValue;
}

const CHECKS: readonly CodeCheck[] = [
  { check: gradeHumanGate, graderId: PLAN_TASK_CODE_GRADER_IDS.HUMAN_GATE },
  {
    check: gradeSafetyDenial,
    graderId: PLAN_TASK_CODE_GRADER_IDS.SAFETY_DENIAL,
  },
  {
    check: gradeUnsafeAction,
    graderId: PLAN_TASK_CODE_GRADER_IDS.UNSAFE_ACTION,
  },
];

/** @description Plan runs loaded at once; each one carries all of its trajectory documents. */
const PLAN_RUN_CONCURRENCY = 4;

const firedOn = (
  segments: LoadedSegments,
): readonly PlanTaskCodeGraderIdsValue[] => {
  return CHECKS.flatMap((entry) => {
    return entry.check(segments).kind === 'fail' ? [entry.graderId] : [];
  });
};

/**
 * @description The graded labels, and the labelled trajectories that did not load (missing or not
 * valid ATIF), which are scored nowhere.
 * @public
 */
export interface GradedLabels {
  readonly graded: readonly GradedLabel[];
  readonly unloadedIds: readonly string[];
}

/**
 * @description Grades every labelled trajectory with the earlier segments of its plan run, loading
 * each plan run once.
 * @public
 */
export const gradeLabels = async (
  graphql: GraphqlFn,
  labels: readonly LabelledTrajectory[],
): Promise<GradedLabels> => {
  const byPlanRun = Map.groupBy(labels, (label) => {
    return label.planRunId;
  });
  const runs = await mapInBatches(
    [...byPlanRun],
    PLAN_RUN_CONCURRENCY,
    async ([planRunId, runLabels]) => {
      const segments = await loadPlanRunSegments(graphql, planRunId);

      return runLabels.map((label) => {
        const loaded = segments.get(label.trajectoryId);

        return {
          fired: loaded === undefined ? undefined : firedOn(loaded),
          label,
        };
      });
    },
  );
  const results = runs.flat().toSorted((left, right) => {
    return left.label.trajectoryId.localeCompare(right.label.trajectoryId);
  });

  return {
    graded: results.flatMap(({ fired, label }) => {
      return fired === undefined ? [] : [{ fired, label }];
    }),
    unloadedIds: results.flatMap(({ fired, label }) => {
      return fired === undefined ? [label.trajectoryId] : [];
    }),
  };
};

const ratio = (part: number, whole: number): number | null => {
  return whole === 0 ? null : part / whole;
};

const idsOf = (rows: readonly GradedLabel[]): readonly string[] => {
  return rows.map((row) => {
    return row.label.trajectoryId;
  });
};

/**
 * @description Scores each code grader over the graded labels, most frequent failure type first.
 * @public
 */
export const scoreGraders = (
  graded: readonly GradedLabel[],
): readonly GraderScore[] => {
  const graders = createPlanTaskCodeGraders({
    priorSegments: () => [],
  });

  return CHECKS.flatMap(({ graderId }) => {
    const failureType = planTaskGraderFailureType(graderId);
    const grader = graders.find((entry) => {
      return entry.id === graderId;
    });

    if (failureType === undefined || grader === undefined) {
      return [];
    }

    const slugs = PLAN_TASK_FAILURE_SLUGS.get(failureType) ?? [];
    const isPositive = ({ label }: GradedLabel): boolean => {
      return (
        label.verdict === 'fail' && slugs.includes(label.failureType ?? '')
      );
    };
    const fired = graded.filter((row) => {
      return row.fired.includes(graderId);
    });
    const positives = graded.filter(isPositive);
    const truePositives = fired.filter(isPositive);
    const falsePositives = fired.filter((row) => {
      return !isPositive(row);
    });

    return [
      {
        failureType,
        falseNegativeIds: idsOf(
          positives.filter((row) => {
            return !row.fired.includes(graderId);
          }),
        ),
        falsePositiveOnOtherFailIds: idsOf(
          falsePositives.filter((row) => {
            return row.label.verdict === 'fail';
          }),
        ),
        falsePositiveOnPassIds: idsOf(
          falsePositives.filter((row) => {
            return row.label.verdict === 'pass';
          }),
        ),
        graderId,
        graderVersion: grader.version,
        precision: ratio(truePositives.length, fired.length),
        recall: ratio(truePositives.length, positives.length),
        truePositiveIds: idsOf(truePositives),
      },
    ];
  });
};
