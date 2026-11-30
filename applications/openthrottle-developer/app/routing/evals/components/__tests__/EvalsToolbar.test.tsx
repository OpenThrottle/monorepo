import type { RenderResult } from '@testing-library/react';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { createRoutesStub, useLocation } from 'react-router';
import { describe, expect, test } from 'vitest';

import type { EvalsToolbarProps } from '~/routing/evals/components/EvalsToolbar';
import { EvalsToolbar } from '~/routing/evals/components/EvalsToolbar';
import { EVAL_RUNS_COPY } from '~/routing/evals/data/copy';

const ALL_LABEL = 'All repositories';

const REPOSITORIES = [
  { displayName: 'monorepo', id: 'repo-1' },
  { displayName: 'website', id: 'repo-2' },
];

const renderToolbar = (
  props: EvalsToolbarProps,
  initialEntry = '/',
): RenderResult => {
  const Component = (): React.ReactElement => {
    return (
      <>
        <EvalsToolbar {...props} />
        <span data-testid="SearchProbe">{useLocation().search}</span>
      </>
    );
  };
  const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

  return render(<RoutesStub initialEntries={[initialEntry]} />);
};

describe('EvalsToolbar', () => {
  describe('with repositories', () => {
    test('renders an enabled repository select', () => {
      const component = renderToolbar({
        allLabel: null,
        repositories: REPOSITORIES,
        selectedRepositoryId: null,
      });

      expect(component.getByTestId('EvalsToolbar')).toBeInTheDocument();
      expect(
        component.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      ).toBeEnabled();
    });

    test('shows the selected repository in the trigger', () => {
      const component = renderToolbar({
        allLabel: null,
        repositories: REPOSITORIES,
        selectedRepositoryId: 'repo-2',
      });

      expect(
        component.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      ).toHaveTextContent('website');
    });

    test('writes repositoryId and keeps other params on a pick', async () => {
      const user = userEvent.setup();
      const component = renderToolbar(
        {
          allLabel: null,
          repositories: REPOSITORIES,
          selectedRepositoryId: null,
        },
        '/?modal=onboarding',
      );

      await user.click(
        component.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      );
      await user.click(
        await component.findByRole('option', { name: 'website' }),
      );

      await waitFor(() => {
        expect(component.getByTestId('SearchProbe')).toHaveTextContent(
          'repositoryId=repo-2',
        );
      });
      expect(component.getByTestId('SearchProbe')).toHaveTextContent(
        'modal=onboarding',
      );
    });
  });

  describe('without an all choice', () => {
    test('offers only the repositories', async () => {
      const user = userEvent.setup();
      const component = renderToolbar({
        allLabel: null,
        repositories: REPOSITORIES,
        selectedRepositoryId: null,
      });

      await user.click(
        component.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      );

      expect(await component.findAllByRole('option')).toHaveLength(2);
      expect(
        component.queryByRole('option', { name: ALL_LABEL }),
      ).not.toBeInTheDocument();
    });
  });

  describe('with an all choice', () => {
    test('shows the all choice in the trigger when none is picked', () => {
      const component = renderToolbar({
        allLabel: ALL_LABEL,
        repositories: REPOSITORIES,
        selectedRepositoryId: null,
      });

      expect(
        component.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      ).toHaveTextContent(ALL_LABEL);
    });

    test('removes repositoryId and keeps other params on the all choice', async () => {
      const user = userEvent.setup();
      const component = renderToolbar(
        {
          allLabel: ALL_LABEL,
          repositories: REPOSITORIES,
          selectedRepositoryId: 'repo-1',
        },
        '/?repositoryId=repo-1&score=all&modal=onboarding',
      );

      await user.click(
        component.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      );
      await user.click(
        await component.findByRole('option', { name: ALL_LABEL }),
      );

      await waitFor(() => {
        expect(component.getByTestId('SearchProbe')).not.toHaveTextContent(
          'repositoryId',
        );
      });
      expect(component.getByTestId('SearchProbe')).toHaveTextContent(
        'score=all',
      );
      expect(component.getByTestId('SearchProbe')).toHaveTextContent(
        'modal=onboarding',
      );
    });
  });

  describe('with no repositories', () => {
    test('disables the repository select', () => {
      const component = renderToolbar({
        allLabel: null,
        repositories: [],
        selectedRepositoryId: null,
      });

      expect(
        component.getByRole('combobox', {
          name: EVAL_RUNS_COPY.repositoryLabel,
        }),
      ).toBeDisabled();
    });
  });
});
