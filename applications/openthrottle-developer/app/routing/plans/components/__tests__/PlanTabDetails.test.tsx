import { Tabs, TooltipProvider } from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { describe, expect, test, vi } from 'vitest';

import type {
  PlanDetailsFragment,
  PlanRunHistoryEntryFragment,
  PlanRunJobMetricsEntryFragment,
  PlanTaskRowFragment,
} from '~/__generated__/graphql';
import {
  buildPlanDetailLoaderData,
  renderWithPlanDetailRouteData,
} from '~/routing/plans/testing/plan-detail-route-data';

import type { PlanTabDetailsProps } from '../PlanTabDetails';
import { PlanTabDetails } from '../PlanTabDetails';

const mockPlan: PlanDetailsFragment = {
  afterHooks: [],
  assignee: 'visormatt',
  author: 'visormatt',
  beforeHooks: [],
  category: 'feature',
  createdAt: '2025-01-01T00:00:00Z',
  description: 'Plan description',
  id: '0c2720a9-920f-4b16-865a-f803eb444e18',
  jobRunHooksJson: '[]',
  project: null,
  projectId: '11111111-1111-4111-8111-111111111111',
  projectRelation: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Test Project',
  },
  runConfigJson: '{}',
  runnableTaskCount: 1,
  scheduledRunAt: null,
  scheduledRunId: null,
  status: 'IN_PROGRESS',
  summary: 'Plan summary',
  tags: [],
  title: 'Test Plan',
  updatedAt: '2025-01-02T00:00:00Z',
};

const defaultRecent: PlanRunJobMetricsEntryFragment[] = [];

const defaultPlanRunAuditRows: PlanRunHistoryEntryFragment[] = [];

describe('PlanTabDetails Component', () => {
  test('renders overview tab with workflow transparency', async () => {
    const setFullscreen = vi.fn<PlanTabDetailsProps['setFullscreen']>();
    const props: PlanTabDetailsProps = {
      fullscreen: false,
      setFullscreen,
    };

    const { findAllByText } = renderWithPlanDetailRouteData(
      <TooltipProvider>
        <Tabs value="overview">
          <PlanTabDetails {...props} />
        </Tabs>
      </TooltipProvider>,
      buildPlanDetailLoaderData({
        plan: mockPlan,
        runHistory: Promise.resolve({
          planRunAuditRows: defaultPlanRunAuditRows,
          planRunMetrics: defaultRecent,
        }),
        tasks: [],
      }),
    );

    // Disabled w/ default feature flag
    // expect(getByTestId('PlanWorkflowRunTransparency')).toBeInTheDocument();

    // MarkdownRenderer compiles the description asynchronously, so await it.
    expect(
      (await findAllByText('Plan description')).length,
    ).toBeGreaterThanOrEqual(1);
  });

  test('skips a task with malformed requirementsJson instead of throwing', async () => {
    const baseTask: PlanTaskRowFragment = {
      assignee: null,
      category: 'feature',
      createdAt: '2025-01-01T00:00:00Z',
      description: null,
      hookRole: null,
      id: 'task-1',
      planId: mockPlan.id,
      projectRelation: null,
      requirementsJson: '{not json',
      sortOrder: 1000,
      status: 'PENDING',
      summary: null,
      title: 'Malformed task',
      updatedAt: '2025-01-02T00:00:00Z',
      wave: null,
    };
    const validTask: PlanTaskRowFragment = {
      ...baseTask,
      id: 'task-2',
      requirementsJson: '["Valid requirement"]',
      sortOrder: 2000,
      title: 'Valid task',
    };

    const component = renderWithPlanDetailRouteData(
      <TooltipProvider>
        <Tabs value="overview">
          <PlanTabDetails fullscreen={false} setFullscreen={vi.fn()} />
        </Tabs>
      </TooltipProvider>,
      buildPlanDetailLoaderData({
        plan: mockPlan,
        runHistory: Promise.resolve({
          planRunAuditRows: defaultPlanRunAuditRows,
          planRunMetrics: defaultRecent,
        }),
        tasks: [baseTask, validTask],
      }),
    );

    // MarkdownRenderer compiles the requirements list asynchronously.
    const items = await component.findAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('Valid requirement');
  });
});
