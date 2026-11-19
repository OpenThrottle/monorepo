import { TooltipProvider } from '@openthrottle/react-router-shadcn';
import { cleanup, render } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, test } from 'vitest';

import type { Route } from '@/app/routes/+types/rules._index';
import { RULES_COPY, RULES_ONBOARDING } from '~/routing/rules/data/copy';
import type { RankedTagActionRule } from '~/routing/rules/utils/rule-groups';
import { buildRootMatch } from '~/testing/buildRootMatch';

import Index from '../rules._index';

const enabledRule: RankedTagActionRule = {
  actionPayloadJson: '{"placement":"first","skillSlug":"grilling"}',
  actionType: 'inject-task',
  createdAt: '2026-01-01T00:00:00.000Z',
  enabled: true,
  environment: null,
  id: 'rule-enabled',
  projectId: null,
  repositoryId: null,
  specificity: 2,
  status: 'PENDING',
  tagAll: ['breakdown'],
  title: 'Grill breakdowns',
  updatedAt: '2026-01-01T00:00:00.000Z',
  userId: 'user-1',
};

const disabledRule: RankedTagActionRule = {
  actionPayloadJson: '{"skillSlug":"docs"}',
  actionType: 'availability-exception',
  createdAt: '2026-01-02T00:00:00.000Z',
  enabled: false,
  environment: 'staging',
  id: 'rule-disabled',
  projectId: null,
  repositoryId: 'repo-1',
  specificity: 4,
  status: null,
  tagAll: ['docs'],
  title: 'Docs exception',
  updatedAt: '2026-01-02T00:00:00.000Z',
  userId: 'user-1',
};

const projects = [{ id: 'proj-1', name: 'Platform' }];
const repositories = [{ id: 'repo-1', name: 'monorepo' }];

const matchesFor = (
  rules: RankedTagActionRule[],
): Route.ComponentProps['matches'] => {
  return [
    buildRootMatch(),
    {
      handle: undefined,
      id: 'routes/rules._index',
      loaderData: { projects, repositories, rules },
      params: {},
      pathname: '/rules',
    },
  ];
};

const renderIndex = (
  rules: RankedTagActionRule[],
  initialEntry = '/rules',
): ReturnType<typeof render> => {
  // useFetcher + useSearchParams require a data router.
  const Wrapped = (): React.ReactElement => {
    return (
      <TooltipProvider>
        <Index
          actionData={undefined}
          loaderData={{ projects, repositories, rules }}
          matches={matchesFor(rules)}
          params={{}}
        />
      </TooltipProvider>
    );
  };
  const RoutesStub = createRoutesStub([{ Component: Wrapped, path: '/rules' }]);

  return render(<RoutesStub initialEntries={[initialEntry]} />);
};

describe('routes/rules._index.tsx', () => {
  afterEach(() => {
    cleanup();
  });

  test('composes stats, introduction, toolbar, and table', () => {
    const component = renderIndex([enabledRule, disabledRule]);

    // Stats are collapsed until ?stats=open; the panel and its toggle are present.
    expect(component.queryByTestId('RulesStats')).not.toBeInTheDocument();
    expect(component.getByTestId('GlobalStatsPanel')).toHaveAttribute(
      'data-state',
      'closed',
    );
    expect(
      component.getByTestId('GlobalStatsToggleButton'),
    ).toBeInTheDocument();
    expect(component.getByTestId('RulesIntroduction')).toBeInTheDocument();
    expect(
      component.getByRole('heading', { name: RULES_COPY.pageTitle }),
    ).toBeInTheDocument();
    expect(component.getByText(RULES_COPY.pageDescription)).toBeInTheDocument();
    expect(component.getByTestId('RulesToolbar')).toBeInTheDocument();
    expect(component.getByTestId('RulesTable')).toBeInTheDocument();
    expect(component.getByText(enabledRule.title)).toBeInTheDocument();
    expect(component.getByText(disabledRule.title)).toBeInTheDocument();
    expect(
      component.getByRole('link', { name: RULES_COPY.newRuleAction }),
    ).toHaveAttribute('href', '/rules/new');
  });

  test('shows the onboarding pitch for a new user (empty + unfiltered)', () => {
    const component = renderIndex([]);

    // New-user block replaces the toolbar/table; RulesEmpty is not used here.
    expect(
      component.getByTestId('GlobalFeatureOnboarding'),
    ).toBeInTheDocument();
    expect(component.getByTestId('RulesIntroduction')).toBeInTheDocument();
    expect(component.queryByTestId('RulesTable')).not.toBeInTheDocument();
    expect(component.queryByTestId('RulesEmpty')).not.toBeInTheDocument();
    expect(
      component.getByRole('link', { name: RULES_ONBOARDING.cta.label }),
    ).toHaveAttribute('href', '/rules/new');
  });

  test('renders the onboarding trigger in the header when populated', () => {
    const component = renderIndex([enabledRule, disabledRule]);

    expect(
      component.getByTestId('GlobalFeatureOnboardingTrigger'),
    ).toBeInTheDocument();
    // The pitch is not inline when the list is populated.
    expect(
      component.queryByTestId('GlobalFeatureOnboarding'),
    ).not.toBeInTheDocument();
  });

  test('reveals the onboarding modal over a populated list via ?modal=onboarding', () => {
    const component = renderIndex(
      [enabledRule, disabledRule],
      '/rules?modal=onboarding',
    );

    expect(
      component.getByTestId('GlobalFeatureOnboarding'),
    ).toBeInTheDocument();
    // Same pitch and CTA as the empty-state block.
    expect(
      component.getByRole('link', { name: RULES_ONBOARDING.cta.label }),
    ).toHaveAttribute('href', '/rules/new');
  });

  test('filters rules client-side from enabled search param', () => {
    const component = renderIndex(
      [enabledRule, disabledRule],
      '/rules?enabled=disabled',
    );

    expect(component.queryByText(enabledRule.title)).not.toBeInTheDocument();
    expect(component.getByText(disabledRule.title)).toBeInTheDocument();
  });

  test('filters rules client-side from q search param', () => {
    const component = renderIndex([enabledRule, disabledRule], '/rules?q=docs');

    expect(component.queryByText(enabledRule.title)).not.toBeInTheDocument();
    expect(component.getByText(disabledRule.title)).toBeInTheDocument();
  });

  test('groups rules by scope with Global first, then the repository', () => {
    const component = renderIndex([disabledRule, enabledRule]);
    const kinds = component
      .getAllByTestId('RulesTableGroup')
      .map((group) => group.getAttribute('data-group-kind'));

    expect(kinds).toEqual(['global', 'repository']);
    expect(
      component.getByRole('heading', { level: 2, name: /monorepo/ }),
    ).toBeInTheDocument();
  });

  test('filters to Global rules from the scope search param', () => {
    const component = renderIndex(
      [enabledRule, disabledRule],
      '/rules?scope=global',
    );

    expect(component.getByText(enabledRule.title)).toBeInTheDocument();
    expect(component.queryByText(disabledRule.title)).not.toBeInTheDocument();
  });

  test('filters to one repository from the scope search param', () => {
    const component = renderIndex(
      [enabledRule, disabledRule],
      '/rules?scope=repo-1',
    );

    expect(component.queryByText(enabledRule.title)).not.toBeInTheDocument();
    expect(component.getByText(disabledRule.title)).toBeInTheDocument();
  });

  test('shows the scope filter in the toolbar', () => {
    const component = renderIndex([enabledRule, disabledRule]);

    expect(
      component.getByRole('combobox', { name: RULES_COPY.scopeFilterLabel }),
    ).toBeInTheDocument();
  });

  test('shows filtered-empty copy when filters match nothing', () => {
    const component = renderIndex(
      [enabledRule, disabledRule],
      '/rules?q=zzzz-no-match',
    );

    expect(component.getByTestId('RulesEmpty')).toBeInTheDocument();
    expect(
      component.getByRole('heading', { name: RULES_COPY.filteredEmptyTitle }),
    ).toBeInTheDocument();
    expect(
      component.getByRole('link', { name: RULES_COPY.clearFiltersAction }),
    ).toHaveAttribute('href', '/rules');
  });
});
