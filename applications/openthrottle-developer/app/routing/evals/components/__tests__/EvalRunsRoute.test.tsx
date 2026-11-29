import { TooltipProvider } from '@openthrottle/react-router-shadcn';
import type { RenderResult } from '@testing-library/react';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { createRoutesStub, useLocation } from 'react-router';
import { describe, expect, test } from 'vitest';

import type { EvalRunsRouteProps } from '~/routing/evals/components/EvalRunsRoute';
import { EvalRunsRoute } from '~/routing/evals/components/EvalRunsRoute';
import { EVAL_RUNS_COPY } from '~/routing/evals/data/copy';
import { MOCK_RUN_ROW } from '~/routing/evals/data/mock.eval-report';

const REPOSITORIES = [{ displayName: 'monorepo', id: 'repo-1' }];

const renderRoute = (
  props: EvalRunsRouteProps,
  initialEntry = '/',
): RenderResult => {
  const Component = (): React.ReactElement => {
    return (
      <TooltipProvider delayDuration={0}>
        <EvalRunsRoute {...props} />
        <span data-testid="SearchProbe">{useLocation().search}</span>
      </TooltipProvider>
    );
  };
  const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

  return render(<RoutesStub initialEntries={[initialEntry]} />);
};

describe('EvalRunsRoute', () => {
  describe('with no repository registered', () => {
    test('shows the onboarding block and no toolbar', () => {
      const component = renderRoute({
        datasets: null,
        repositories: [],
        selectedRepositoryId: null,
      });

      expect(component.getByTestId('EvalsIntroduction')).toBeInTheDocument();
      expect(component.getByTestId('EvalsTabs')).toBeInTheDocument();
      expect(
        component.getByTestId('GlobalFeatureOnboarding'),
      ).toBeInTheDocument();
      expect(component.queryByTestId('EvalsToolbar')).not.toBeInTheDocument();
    });
  });

  describe('with repositories but none selected', () => {
    test('shows the toolbar and a pick prompt, not the onboarding block', () => {
      const component = renderRoute({
        datasets: null,
        repositories: REPOSITORIES,
        selectedRepositoryId: null,
      });

      expect(component.getByTestId('EvalsToolbar')).toBeInTheDocument();
      expect(
        component.getByText(EVAL_RUNS_COPY.pickRepository),
      ).toBeInTheDocument();
      expect(
        component.queryByTestId('GlobalFeatureOnboarding'),
      ).not.toBeInTheDocument();
      expect(component.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  describe('with a repository selected', () => {
    test('lists each dataset with its runs and links each report', () => {
      const component = renderRoute({
        datasets: [
          {
            id: 'dataset-1',
            name: 'plan-failures',
            runs: [MOCK_RUN_ROW],
            version: 2,
          },
          { id: 'dataset-2', name: 'empty-set', runs: [], version: 1 },
        ],
        repositories: REPOSITORIES,
        selectedRepositoryId: 'repo-1',
      });

      expect(component.getByTestId('EvalsToolbar')).toBeInTheDocument();
      expect(
        component.getByRole('region', { name: 'plan-failures' }),
      ).toBeInTheDocument();
      expect(
        component.getByRole('region', { name: 'empty-set' }),
      ).toBeInTheDocument();
      expect(component.getAllByRole('table')).toHaveLength(1);
      expect(
        component.getByRole('link', { name: EVAL_RUNS_COPY.openReport }),
      ).toHaveAttribute('href', '/evals/runs/run-base');
    });

    test('says when the repository has no datasets', () => {
      const component = renderRoute({
        datasets: [],
        repositories: REPOSITORIES,
        selectedRepositoryId: 'repo-1',
      });

      expect(
        component.getByText(EVAL_RUNS_COPY.emptyDatasets),
      ).toBeInTheDocument();
      expect(component.queryByRole('table')).not.toBeInTheDocument();
    });

    test('keeps repositoryId while How it works opens and closes', async () => {
      const user = userEvent.setup();
      const component = renderRoute(
        {
          datasets: [],
          repositories: REPOSITORIES,
          selectedRepositoryId: 'repo-1',
        },
        '/?repositoryId=repo-1',
      );

      await user.click(component.getByTestId('GlobalFeatureOnboardingTrigger'));

      await waitFor(() => {
        expect(component.getByRole('dialog')).toBeInTheDocument();
      });
      const openSearch = component.getByTestId('SearchProbe').textContent ?? '';

      expect(openSearch).toContain('modal=onboarding');
      expect(openSearch).toContain('repositoryId=repo-1');

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(component.queryByRole('dialog')).not.toBeInTheDocument();
      });
      const closedSearch =
        component.getByTestId('SearchProbe').textContent ?? '';

      expect(closedSearch).not.toContain('modal=onboarding');
      expect(closedSearch).toContain('repositoryId=repo-1');
    });
  });
});
