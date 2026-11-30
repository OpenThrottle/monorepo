import { describe, expect, it } from 'vitest';

import type { GraphqlFn } from '../eval-graphql.ts';
import { loadHumanLabels } from '../loadHumanLabels.ts';

const group = (labelledCount: number, ...ids: readonly string[]) => {
  return {
    labelledCount,
    trajectories: ids.map((id) => {
      return { id, planRunId: 'run-1' };
    }),
  };
};

const row = (rater: string, updatedAt: string) => {
  return { failureType: null, rater, updatedAt, verdict: 'pass' };
};

const graphql: GraphqlFn = (query, variables) => {
  if (query.includes('agentTrajectoryPlanGroups')) {
    const isFirstPage = variables.after === null;
    const groups = isFirstPage
      ? [group(2, 'b', 'a'), group(0, 'unlabelled')]
      : [group(1, 'c', 'a')];

    return Promise.resolve({
      agentTrajectoryPlanGroups: {
        endCursor: 'next',
        groups,
        hasNextPage: isFirstPage,
      },
    });
  }

  const day = variables.trajectoryId === 'c' ? '29' : '28';

  return Promise.resolve({
    agentTrajectoryLabels: [
      row('me', `2026-11-${day}T00:00:00Z`),
      row('someone-else', '2026-11-28T00:00:00Z'),
    ],
  });
};

const idsIn = async (
  labelledSince: string | undefined,
  labelledUntil: string | undefined,
): Promise<readonly string[]> => {
  const labels = await loadHumanLabels(graphql, {
    labelledSince,
    labelledUntil,
    rater: 'me',
  });

  return labels.map((label) => {
    return label.trajectoryId;
  });
};

describe('loadHumanLabels', () => {
  it('reads every page, skips unlabelled groups and keeps one label per trajectory', async () => {
    await expect(idsIn(undefined, undefined)).resolves.toEqual(['a', 'b', 'c']);
  });

  it('keeps only labels written inside the window', async () => {
    await expect(idsIn('2026-11-29T00:00:00Z', undefined)).resolves.toEqual([
      'c',
    ]);
    await expect(idsIn(undefined, '2026-11-28T00:00:00Z')).resolves.toEqual([
      'a',
      'b',
    ]);
  });

  it('rejects when the listing has no groups', async () => {
    await expect(
      loadHumanLabels(
        () => {
          return Promise.resolve({});
        },
        { labelledSince: undefined, labelledUntil: undefined, rater: 'me' },
      ),
    ).rejects.toThrow('returned no groups');
  });
});
