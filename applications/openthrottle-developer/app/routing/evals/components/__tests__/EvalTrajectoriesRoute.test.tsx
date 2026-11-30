import { waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { useLocation } from 'react-router';
import { describe, expect, test } from 'vitest';

import {
  EVAL_RUNS_COPY,
  EVAL_TRAJECTORIES_COPY,
  EVAL_TRAJECTORIES_ONBOARDING,
} from '~/routing/evals/data/copy';
import { MOCK_PLAN_GROUP_PAGE } from '~/routing/evals/data/mock.trajectory-plan-groups';
import { renderEvals } from '~/routing/evals/testing/renderEvals';

import type { EvalTrajectoriesRouteProps } from '../EvalTrajectoriesRoute';
import { EvalTrajectoriesRoute } from '../EvalTrajectoriesRoute';

const PROPS: EvalTrajectoriesRouteProps = {
  filter: 'unscored',
  page: MOCK_PLAN_GROUP_PAGE,
  repositories: [{ displayName: 'monorepo', id: 'repo-1' }],
  selectedRepositoryId: null,
};

const SearchProbe = (): React.ReactElement => {
  return <span data-testid="SearchProbe">{useLocation().search}</span>;
};

describe('EvalTrajectoriesRoute Component', () => {
  describe('the shared chrome', () => {
    test('renders the evals header with its How it works trigger', () => {
      const component = renderEvals(<EvalTrajectoriesRoute {...PROPS} />);

      expect(component.getByTestId('EvalsIntroduction')).toBeInTheDocument();
      expect(
        component.getByText(EVAL_TRAJECTORIES_COPY.pageDescription),
      ).toBeInTheDocument();
      expect(
        component.getByTestId('GlobalFeatureOnboardingTrigger'),
      ).toBeInTheDocument();
    });

    test('puts the score filter in the toolbar beside the repository select', () => {
      const component = renderEvals(<EvalTrajectoriesRoute {...PROPS} />);
      const toolbar = within(component.getByTestId('EvalsToolbar'));

      expect(
        toolbar.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      ).toHaveTextContent(EVAL_TRAJECTORIES_COPY.allRepositories);
      expect(toolbar.getByTestId('TrajectoryScoreFilter')).toBeInTheDocument();
    });

    test('keeps the toolbar, select disabled, with no repository registered', () => {
      const component = renderEvals(
        <EvalTrajectoriesRoute {...PROPS} repositories={[]} />,
      );
      const toolbar = within(component.getByTestId('EvalsToolbar'));

      expect(
        toolbar.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      ).toBeDisabled();
      expect(toolbar.getByTestId('TrajectoryScoreFilter')).toBeInTheDocument();
    });

    test('keeps repositoryId and the score filter while How it works opens and closes', async () => {
      const user = userEvent.setup();
      const component = renderEvals(
        <>
          <EvalTrajectoriesRoute
            {...PROPS}
            filter="all"
            selectedRepositoryId="repo-1"
          />
          <SearchProbe />
        </>,
        {
          action: undefined,
          initialEntry: '/?repositoryId=repo-1&score=all',
          path: undefined,
        },
      );

      await user.click(component.getByTestId('GlobalFeatureOnboardingTrigger'));

      await waitFor(() => {
        expect(component.getByRole('dialog')).toHaveTextContent(
          EVAL_TRAJECTORIES_ONBOARDING.tagline,
        );
      });
      const openSearch = component.getByTestId('SearchProbe').textContent ?? '';

      expect(openSearch).toContain('modal=onboarding');
      expect(openSearch).toContain('repositoryId=repo-1');
      expect(openSearch).toContain('score=all');

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(component.queryByRole('dialog')).not.toBeInTheDocument();
      });
      const closedSearch =
        component.getByTestId('SearchProbe').textContent ?? '';

      expect(closedSearch).not.toContain('modal=onboarding');
      expect(closedSearch).toContain('repositoryId=repo-1');
      expect(closedSearch).toContain('score=all');
    });
  });

  describe('with plan groups', () => {
    test('renders the header, tabs, toolbar, every group and load more', () => {
      const component = renderEvals(<EvalTrajectoriesRoute {...PROPS} />);

      expect(component.getByTestId('EvalsTabs')).toBeInTheDocument();
      expect(component.getByTestId('EvalsToolbar')).toBeInTheDocument();
      expect(
        component.getByTestId('TrajectoryScoreFilter'),
      ).toBeInTheDocument();
      expect(component.getAllByTestId('TrajectoryPlanGroup')).toHaveLength(2);
      expect(component.queryByTestId('EvalTrajectoriesEmpty')).toBeNull();
      expect(
        component.getByRole('button', {
          name: EVAL_TRAJECTORIES_COPY.loadMore,
        }),
      ).toBeEnabled();
    });

    test("offers Start scoring at a group's first unscored trajectory", () => {
      const component = renderEvals(<EvalTrajectoriesRoute {...PROPS} />);

      const links = component.getAllByRole('link', {
        name: EVAL_TRAJECTORIES_COPY.startScoring,
      });

      expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '/evals/trajectories/trajectory-plan-1',
        '/evals/trajectories/trajectory-gone-1',
      ]);
    });

    test('keeps the selected repository in the filter links', () => {
      const component = renderEvals(
        <EvalTrajectoriesRoute {...PROPS} selectedRepositoryId="repo-1" />,
      );
      const filterLinks = component
        .getByTestId('TrajectoryScoreFilter')
        .querySelectorAll('a');

      expect(
        Array.from(filterLinks).map((link) => link.getAttribute('href')),
      ).toEqual([
        '/evals/trajectories?repositoryId=repo-1',
        '/evals/trajectories?score=scored&repositoryId=repo-1',
        '/evals/trajectories?score=all&repositoryId=repo-1',
      ]);
    });
  });

  describe('on the last page', () => {
    test('offers no load more', () => {
      const component = renderEvals(
        <EvalTrajectoriesRoute
          {...PROPS}
          page={{ ...MOCK_PLAN_GROUP_PAGE, hasNextPage: false }}
        />,
      );

      expect(
        component.queryByRole('button', {
          name: EVAL_TRAJECTORIES_COPY.loadMore,
        }),
      ).toBeNull();
    });
  });

  describe('with no plan groups', () => {
    test('shows the empty state', () => {
      const component = renderEvals(
        <EvalTrajectoriesRoute
          {...PROPS}
          page={{ endCursor: null, groups: [], hasNextPage: false }}
        />,
      );

      expect(
        component.getByTestId('EvalTrajectoriesEmpty'),
      ).toBeInTheDocument();
      expect(component.queryAllByTestId('TrajectoryPlanGroup')).toHaveLength(0);
    });
  });
});
