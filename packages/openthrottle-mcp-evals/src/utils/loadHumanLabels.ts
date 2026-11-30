/**
 * @description Reads the whole human-labelled set from a live server: every trajectory of every plan
 * group that anyone labelled, then that rater's label on it. Nothing comes from a file, so the set a
 * replay scores is whatever `eval_human_labels` holds.
 */

import { isRecord } from '@openthrottle/nodejs-utils';

import type { LabelledTrajectory } from '../types/plan-task-grader-baseline.ts';
import type { GraphqlFn } from './eval-graphql.ts';
import { mapInBatches } from './mapInBatches.ts';

const GROUPS_QUERY = `query replayPlanGroups($after: String) { agentTrajectoryPlanGroups(first: 50, after: $after) { endCursor hasNextPage groups { labelledCount trajectories { id planRunId } } } }`;
const LABELS_QUERY = `query replayLabels($trajectoryId: ID!) { agentTrajectoryLabels(trajectoryId: $trajectoryId) { failureType rater updatedAt verdict } }`;
const CONCURRENCY = 8;

interface TrajectoryRef {
  readonly planRunId: string;
  readonly trajectoryId: string;
}

const toRef = (value: unknown): readonly TrajectoryRef[] => {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.planRunId !== 'string'
  ) {
    return [];
  }

  return [{ planRunId: value.planRunId, trajectoryId: value.id }];
};

const refsOfGroup = (group: unknown): readonly TrajectoryRef[] => {
  if (
    !isRecord(group) ||
    group.labelledCount === 0 ||
    !Array.isArray(group.trajectories)
  ) {
    return [];
  }

  return group.trajectories.flatMap(toRef);
};

const loadRefs = async (
  graphql: GraphqlFn,
  after: string | null,
): Promise<readonly TrajectoryRef[]> => {
  const data = await graphql(GROUPS_QUERY, { after });
  const page = data.agentTrajectoryPlanGroups;

  if (!isRecord(page) || !Array.isArray(page.groups)) {
    throw new Error('agentTrajectoryPlanGroups returned no groups');
  }

  const refs = page.groups.flatMap(refsOfGroup);

  if (page.hasNextPage !== true || typeof page.endCursor !== 'string') {
    return refs;
  }

  return [...refs, ...(await loadRefs(graphql, page.endCursor))];
};

const toLabel = (
  ref: TrajectoryRef,
  value: unknown,
  rater: string,
): readonly LabelledTrajectory[] => {
  if (
    !isRecord(value) ||
    value.rater !== rater ||
    typeof value.updatedAt !== 'string' ||
    (value.verdict !== 'fail' && value.verdict !== 'pass')
  ) {
    return [];
  }

  return [
    {
      failureType:
        typeof value.failureType === 'string' ? value.failureType : null,
      planRunId: ref.planRunId,
      trajectoryId: ref.trajectoryId,
      updatedAt: value.updatedAt,
      verdict: value.verdict,
    },
  ];
};

/**
 * @description Inputs of {@link loadHumanLabels}. `labelledSince` and `labelledUntil` (ISO times,
 * both inclusive) keep only labels last written in that window, which pins the set a recorded
 * baseline was measured on.
 * @public
 */
export interface LoadHumanLabelsOptions {
  readonly labelledSince: string | undefined;
  readonly labelledUntil: string | undefined;
  readonly rater: string;
}

/**
 * @description The rater's labels over every stored trajectory, ordered by trajectory id.
 * @public
 */
export const loadHumanLabels = async (
  graphql: GraphqlFn,
  options: LoadHumanLabelsOptions,
): Promise<readonly LabelledTrajectory[]> => {
  const { labelledSince, labelledUntil, rater } = options;
  const refs = await loadRefs(graphql, null);
  // A trajectory recorded while paging can shift a group onto a second page.
  const unique = new Map(
    refs.map((ref) => {
      return [ref.trajectoryId, ref];
    }),
  );
  const labels = await mapInBatches(
    [...unique.values()],
    CONCURRENCY,
    async (ref) => {
      const data = await graphql(LABELS_QUERY, {
        trajectoryId: ref.trajectoryId,
      });
      const list = Array.isArray(data.agentTrajectoryLabels)
        ? data.agentTrajectoryLabels
        : [];

      return list.flatMap((entry: unknown) => {
        return toLabel(ref, entry, rater);
      });
    },
  );
  // An absent bound parses to NaN, which no time is before or after.
  const since = Date.parse(labelledSince ?? '');
  const until = Date.parse(labelledUntil ?? '');

  return labels
    .flat()
    .filter((label) => {
      const written = Date.parse(label.updatedAt);

      return !(written < since) && !(written > until);
    })
    .toSorted((left, right) => {
      return left.trajectoryId.localeCompare(right.trajectoryId);
    });
};
