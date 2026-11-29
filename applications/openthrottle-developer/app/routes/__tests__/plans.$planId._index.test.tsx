import { TooltipProvider } from '@openthrottle/react-router-shadcn';
import { getPublicEnv } from '@openthrottle/react-router-utils';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { createRoutesStub, useSearchParams } from 'react-router';
import { describe, expect, test } from 'vitest';

import type { Route } from '@/app/routes/+types/plans.$planId._index';
import { PLAN_TASKS_EMPTY_COPY } from '~/routing/plans/data/copy';
import {
  buildPlanDetailLoaderData,
  renderWithPlanDetailRouteData,
} from '~/routing/plans/testing/plan-detail-route-data';
import { PLANS_DETAIL_TAB_SEARCH_PARAM } from '~/routing/plans/utils/parsers';

import PlanDetail from '../plans.$planId._index';

type PlanDetailMatches = Route.ComponentProps['matches'];
type PlanDetailLoaderData = Route.ComponentProps['loaderData'];

/**
 * @description Build a fully-typed `matches` tuple for the PlanDetail component. The component
 * ignores `matches`, so the root entry carries a minimal-but-valid root loader
 * payload and the route entry mirrors the seed loader data.
 */
const buildPlanDetailMatches = (
  loaderData: PlanDetailLoaderData,
): PlanDetailMatches => {
  const rootData = {
    backgroundActivities: [],
    canonical: 'http://localhost/',
    chatDock: { collapsedGroupIds: [], isOpen: true },
    defaultEditor: null,
    env: getPublicEnv(),
    permissions: [],
    rootLoaderDiagnostics: {},
    rootLoaderFailure: null,
    serverHealth: {
      api: 'unconfigured',
      database: 'unconfigured',
      redis: 'unconfigured',
      websocket: 'unconfigured',
    },
    user: null,
    userLoadOk: true,
  };

  return [
    {
      handle: undefined,
      id: 'root',
      loaderData: rootData,
      params: {},
      pathname: '/',
    },
    {
      handle: undefined,
      id: 'routes/plans.$planId._index',
      loaderData,
      params: {},
      pathname: '/',
    },
  ];
};

const mockPlan = {
  __typename: 'PlanObject' as const,
  afterHooks: [],
  assignee: 'visormatt',
  author: 'visormatt',
  beforeHooks: [],
  category: 'feature',
  createdAt: '2025-01-01T00:00:00Z',
  description: 'Plan description',
  id: 'plan-1',
  jobRunHooksJson: JSON.stringify({ hooks: [] }),
  projectId: 'proj-1',
  projectRelation: {
    __typename: 'ProjectObject' as const,
    id: 'proj-1',
    name: 'Test Project',
  },
  runConfigJson: JSON.stringify({ version: 1 }),
  status: 'IN_PROGRESS',
  summary: 'Plan summary',
  tags: [],
  title: 'Test Plan',
  updatedAt: '2025-01-02T00:00:00Z',
};

const mockTask = {
  __typename: 'TaskObject' as const,
  category: 'product',
  createdAt: '2025-01-01T00:00:00Z',
  description: 'Task description',
  id: 'task-1',
  planId: 'plan-1',
  requirementsJson: '[]',
  sortOrder: 1000,
  status: 'PENDING',
  summary: null,
  title: 'Test Task',
  updatedAt: '2025-01-02T00:00:00Z',
};

function PlanDetailSearchParamsProbe(): React.ReactElement {
  const [searchParams] = useSearchParams();

  return (
    <span data-testid="plan-detail-search-params">
      {searchParams.toString()}
    </span>
  );
}

describe('routes/plans.$planId.tsx', () => {
  test('should render plan detail with tasks', async () => {
    const user = userEvent.setup();
    const loaderData = buildPlanDetailLoaderData({
      plan: mockPlan,
      tasks: [mockTask],
    });
    const component = renderWithPlanDetailRouteData(
      <TooltipProvider>
        <PlanDetailSearchParamsProbe />
        <PlanDetail
          actionData={undefined}
          loaderData={loaderData}
          matches={buildPlanDetailMatches(loaderData)}
          params={{ planId: mockPlan.id }}
        />
      </TooltipProvider>,
      loaderData,
      { initialEntries: ['/?view=table'] },
    );
    // The plan title header plus the overview tab's "Summary" heading.
    expect(component.getAllByTestId('GlobalHeading').length).toBeGreaterThan(0);

    expect(
      component.getByRole('heading', { name: 'Test Plan' }),
    ).toBeInTheDocument();
    expect(component.getByText('In Progress')).toBeInTheDocument();
    // MarkdownRenderer compiles the description asynchronously, so await it.
    expect(
      (await component.findAllByText('Plan description')).length,
    ).toBeGreaterThan(0);

    await user.click(component.getByRole('tab', { name: /Tasks/ }));

    // Tasks tab content only renders once the search-param navigation settles.
    expect(await component.findByText('Test Task')).toBeInTheDocument();

    const paramsAfterTasks = new URLSearchParams(
      component.getByTestId('plan-detail-search-params').textContent ?? '',
    );
    expect(paramsAfterTasks.get(PLANS_DETAIL_TAB_SEARCH_PARAM)).toBe('tasks');
    expect(paramsAfterTasks.get('view')).toBe('table');
  });

  test('should render plan detail with no tasks', async () => {
    const user = userEvent.setup();
    const loaderData = buildPlanDetailLoaderData({
      plan: mockPlan,
      tasks: [],
    });
    const component = renderWithPlanDetailRouteData(
      <TooltipProvider>
        <PlanDetail
          actionData={undefined}
          loaderData={loaderData}
          matches={buildPlanDetailMatches(loaderData)}
          params={{ planId: mockPlan.id }}
        />
      </TooltipProvider>,
      loaderData,
      { initialEntries: ['/?view=table'] },
    );
    // The plan title header plus the overview tab's "Summary" heading.
    expect(component.getAllByTestId('GlobalHeading').length).toBeGreaterThan(0);

    await user.click(component.getByRole('tab', { name: /Tasks/ }));

    expect(
      await component.findByText(PLAN_TASKS_EMPTY_COPY.title),
    ).toBeInTheDocument();
    expect(
      component.getByText(PLAN_TASKS_EMPTY_COPY.description),
    ).toBeInTheDocument();
  });

  test('should render empty state when plan not found', () => {
    // eslint-disable-next-line react/no-multi-comp -- test-local wrapper component
    const Component = () => {
      return (
        <TooltipProvider>
          <PlanDetail
            actionData={undefined}
            loaderData={buildPlanDetailLoaderData({
              plan: null,
              tasks: [],
            })}
            matches={buildPlanDetailMatches(
              buildPlanDetailLoaderData({
                plan: null,
                tasks: [],
              }),
            )}
            params={{ planId: mockPlan.id }}
          />
        </TooltipProvider>
      );
    };
    const RoutesStub = createRoutesStub([{ Component, path: '/' }]);
    const component = render(<RoutesStub />);
    expect(component.getByTestId('OpenThrottleEmptyState')).toBeInTheDocument();
    expect(component.getByText('Plan not found')).toBeInTheDocument();
    expect(component.getByText(/does not exist/)).toBeInTheDocument();
  });

  test('opens Tasks tab from URL and drops param when switching back to Details', async () => {
    const user = userEvent.setup();
    const loaderData = buildPlanDetailLoaderData({
      plan: mockPlan,
      tasks: [mockTask],
    });
    const component = renderWithPlanDetailRouteData(
      <TooltipProvider>
        <PlanDetailSearchParamsProbe />
        <PlanDetail
          actionData={undefined}
          loaderData={loaderData}
          matches={buildPlanDetailMatches(loaderData)}
          params={{ planId: mockPlan.id }}
        />
      </TooltipProvider>,
      loaderData,
      {
        initialEntries: [`/?${PLANS_DETAIL_TAB_SEARCH_PARAM}=tasks&view=table`],
      },
    );

    const tasksTab = component.getByRole('tab', { name: /Tasks/ });
    expect(tasksTab).toHaveAttribute('data-state', 'active');

    await user.click(component.getByRole('tab', { name: 'Details' }));

    // The tab→search-param navigation is async (loader revalidation); wait for it.
    await waitFor(() => {
      const params = new URLSearchParams(
        component.getByTestId('plan-detail-search-params').textContent ?? '',
      );
      expect(params.get(PLANS_DETAIL_TAB_SEARCH_PARAM)).toBeNull();
    });

    const paramsAfterDetails = new URLSearchParams(
      component.getByTestId('plan-detail-search-params').textContent ?? '',
    );
    expect(paramsAfterDetails.get('view')).toBe('table');
  });

  test('invalid plansDetailTab falls back to Details', () => {
    const loaderData = buildPlanDetailLoaderData({
      plan: mockPlan,
      tasks: [],
    });
    const component = renderWithPlanDetailRouteData(
      <TooltipProvider>
        <PlanDetail
          actionData={undefined}
          loaderData={loaderData}
          matches={buildPlanDetailMatches(loaderData)}
          params={{ planId: mockPlan.id }}
        />
      </TooltipProvider>,
      loaderData,
      {
        initialEntries: [`/?${PLANS_DETAIL_TAB_SEARCH_PARAM}=nope&view=table`],
      },
    );

    expect(component.getByRole('tab', { name: 'Details' })).toHaveAttribute(
      'data-state',
      'active',
    );
  });
});
