import type { ContributionHeatmapValue } from '@openthrottle/react-router-shadcn';

import type { DashboardDailyStatsCardFragment } from '~/__generated__/graphql';

/**
 * @description Sums the six plan + task counts on a daily-stats row into a single
 * "total activity" value for the contributions heatmap.
 */
export const sumDailyStatActivity = (
  item: DashboardDailyStatsCardFragment,
): number => {
  return (
    item.plansCompleted +
    item.plansCreated +
    item.plansUpdated +
    item.tasksCompleted +
    item.tasksCreated +
    item.tasksUpdated
  );
};

/**
 * @description Maps `DashboardDailyStatsCardFragment[]` to `ContributionHeatmap` values,
 * where each day's `count` is its total plan + task activity.
 */
export const mapDailyStatsToContributions = (
  items: DashboardDailyStatsCardFragment[],
): ContributionHeatmapValue[] => {
  return items.map((item) => ({
    count: sumDailyStatActivity(item),
    date: item.date,
  }));
};
