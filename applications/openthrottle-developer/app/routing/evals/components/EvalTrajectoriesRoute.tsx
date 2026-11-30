import { Button, cn } from '@openthrottle/react-router-shadcn';
import {
  GlobalFeatureOnboardingModal,
  GlobalScreen,
} from '@openthrottle/react-router-ui-global';
import * as React from 'react';
import { Link } from 'react-router';

import type {
  AgentTrajectoryPlanGroupPageRowFragment,
  AgentTrajectoryPlanGroupRowFragment,
} from '~/__generated__/graphql';
import { EvalsIntroduction } from '~/routing/evals/components/EvalsIntroduction';
import { EvalsTabs } from '~/routing/evals/components/EvalsTabs';
import { EvalsToolbar } from '~/routing/evals/components/EvalsToolbar';
import { TrajectoryPlanGroup } from '~/routing/evals/components/TrajectoryPlanGroup';
import { TrajectoryScoreFilter } from '~/routing/evals/components/TrajectoryScoreFilter';
import type { TrajectoryScoreFilterValue } from '~/routing/evals/config/defaults';
import { EVALS_TAB } from '~/routing/evals/config/defaults';
import {
  EVAL_TRAJECTORIES_COPY,
  EVAL_TRAJECTORIES_ONBOARDING,
} from '~/routing/evals/data/copy';
import { useTrajectoryPlanGroupPages } from '~/routing/evals/hooks/useTrajectoryPlanGroupPages';
import type { EvalRepository } from '~/routing/evals/types';
import {
  buildTrajectoriesListHref,
  buildTrajectoryViewerHref,
} from '~/routing/evals/utils/hrefs';
import { findFirstUnscoredTrajectory } from '~/routing/evals/utils/scoring';

export interface EvalTrajectoriesRouteProps {
  readonly className?: string;
  readonly filter: TrajectoryScoreFilterValue;
  /** The first page of plan groups, from the route loader. */
  readonly page: AgentTrajectoryPlanGroupPageRowFragment;
  readonly repositories: readonly EvalRepository[];
  /** Null for every repository. */
  readonly selectedRepositoryId: string | null;
}

/**
 * @description The Trajectories tab: the evals header, tabs and toolbar shared
 * with Runs (its repository select offers every repository at once, beside
 * the score filter), then recorded runs grouped by plan and "Load more" for
 * older plans.
 */
export const EvalTrajectoriesRoute = (
  props: EvalTrajectoriesRouteProps,
): React.ReactElement => {
  const { className, filter, page, repositories, selectedRepositoryId } = props;

  // Hooks
  const { groups, hasNextPage, isLoadingMore, onLoadMore } =
    useTrajectoryPlanGroupPages({
      filter,
      initialPage: page,
      repositoryId: selectedRepositoryId,
    });

  // Setup
  const copy = EVAL_TRAJECTORIES_COPY;
  const buildFilterHref = (next: TrajectoryScoreFilterValue): string => {
    return buildTrajectoriesListHref({
      after: null,
      filter: next,
      repositoryId: selectedRepositoryId,
    });
  };

  // Handlers

  // Markup
  const renderStartScoring = (
    group: AgentTrajectoryPlanGroupRowFragment,
  ): React.ReactElement | null => {
    const firstUnscored = findFirstUnscoredTrajectory(group.trajectories);

    if (firstUnscored === null) return null;

    return (
      <Button asChild={true} size="sm" variant="outline">
        <Link to={buildTrajectoryViewerHref(firstUnscored)}>
          {copy.startScoring}
        </Link>
      </Button>
    );
  };
  const empty = (
    <p
      className="text-muted-foreground rounded-md border border-dashed p-6 text-center text-sm"
      data-testid="EvalTrajectoriesEmpty"
    >
      {copy.empty[filter]}
    </p>
  );
  const groupList = (
    <div className="flex flex-col gap-4">
      {groups.map((group) => {
        return (
          <TrajectoryPlanGroup
            actions={renderStartScoring(group)}
            group={group}
            key={group.planId ?? 'unknown'}
          />
        );
      })}
    </div>
  );
  const loadMore = (
    <div className="flex justify-center">
      <Button
        disabled={isLoadingMore}
        onClick={onLoadMore}
        size="sm"
        variant="outline"
      >
        {isLoadingMore ? copy.loadingMore : copy.loadMore}
      </Button>
    </div>
  );

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <GlobalScreen
      className={cn('flex w-full flex-col gap-6 p-4 md:p-8 lg:p-12', className)}
    >
      <GlobalFeatureOnboardingModal content={EVAL_TRAJECTORIES_ONBOARDING} />
      <EvalsIntroduction description={copy.pageDescription} />
      <EvalsTabs active={EVALS_TAB.trajectories} />
      <EvalsToolbar
        allLabel={copy.allRepositories}
        repositories={repositories}
        selectedRepositoryId={selectedRepositoryId}
      >
        <TrajectoryScoreFilter active={filter} buildHref={buildFilterHref} />
      </EvalsToolbar>
      <div className="flex flex-col gap-4" data-testid="EvalTrajectoriesRoute">
        {groups.length > 0 ? groupList : empty}
        {hasNextPage ? loadMore : null}
      </div>
    </GlobalScreen>
  );
};
