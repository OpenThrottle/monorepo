import type { RenderResult } from '@testing-library/react';
import { cleanup, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type {
  PlanDetailsFragment,
  TaskDetailsFragment,
} from '~/__generated__/graphql';
import {
  MOCK_RENDERED_IMAGE,
  MOCK_SOCIAL_POST_REVIEW,
} from '~/routing/plans/data/mock.social-post-review';
import type { SocialPostReviewData } from '~/routing/plans/types/social-post-review';
import { renderRoutesStub } from '~/testing/route-fixtures';

import type { TaskDetailRouteProps } from '../TaskDetailRoute';
import { TaskDetailRoute } from '../TaskDetailRoute';

// FEATURE_BETA_PREVIEW resolves from process.env at module load, so the real
// export is a frozen `false` under test. Mock it as a getter over a hoisted
// box so the suite can exercise both sides of the toolbar and Hooks gate.
const betaPreview = vi.hoisted(() => ({ enabled: true }));

vi.mock('@openthrottle/react-router-utils', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@openthrottle/react-router-utils')>();

  return {
    ...actual,
    get FEATURE_BETA_PREVIEW() {
      return betaPreview.enabled;
    },
  };
});

const mockTask: TaskDetailsFragment = {
  afterHooks: [],
  assignee: 'visormatt',
  beforeHooks: [],
  category: 'implementation',
  createdAt: '2025-01-01T00:00:00Z',
  description: 'Task description',
  hookRole: null,
  id: 'task-1',
  planId: 'plan-1',
  projectRelation: {
    id: 'proj-1',
    name: 'Test Project',
  },
  requirementsJson: '[]',
  sortOrder: 1000,
  status: 'PENDING',
  summary: 'Task summary',
  tags: [],
  title: 'Test Task',
  updatedAt: '2025-01-02T00:00:00Z',
  wave: null,
};

const buildPlan = (status: string): PlanDetailsFragment => {
  return {
    afterHooks: [],
    assignee: null,
    author: 'visormatt',
    beforeHooks: [],
    category: 'feature',
    createdAt: '2025-01-01T00:00:00Z',
    description: null,
    id: 'plan-1',
    jobRunHooksJson: '{"hooks":[]}',
    project: null,
    projectId: null,
    projectRelation: null,
    runConfigJson: '{}',
    runnableTaskCount: 1,
    scheduledRunAt: null,
    scheduledRunId: null,
    status,
    summary: null,
    tags: [],
    title: 'Parent Plan',
    updatedAt: '2025-01-02T00:00:00Z',
  };
};

const buildProps = (
  task: TaskDetailsFragment = mockTask,
  plan: PlanDetailsFragment | null = null,
  socialReview: SocialPostReviewData | null = null,
): TaskDetailRouteProps => {
  return {
    loaderData: {
      linkedArtifacts: [],
      plan,
      planOutputChunks: [],
      socialReview,
      tagVocabulary: [],
      task,
      trajectories: [],
    },
    params: { planId: 'plan-1', taskId: 'task-1' },
    task,
  };
};

const renderRoute = (props: TaskDetailRouteProps): RenderResult => {
  return renderRoutesStub(<TaskDetailRoute {...props} />);
};

describe('TaskDetailRoute Component', () => {
  let component: RenderResult;

  beforeEach(() => {
    betaPreview.enabled = true;
    component = renderRoute(buildProps());
  });

  test('renders heading, the toolbar and the Details tab by default', () => {
    expect(
      component.getByRole('heading', { name: 'Test Task' }),
    ).toBeInTheDocument();
    expect(component.getByTestId('PlanTaskToolbar')).toBeInTheDocument();
    expect(component.getByTestId('TaskDetails')).toBeInTheDocument();
  });

  test('hides the toolbar and Hooks tab without FEATURE_BETA_PREVIEW', () => {
    cleanup();
    betaPreview.enabled = false;
    component = renderRoute(buildProps());

    expect(component.queryByTestId('PlanTaskToolbar')).toBeNull();
    expect(component.queryByRole('tab', { name: /hooks/i })).toBeNull();
    expect(component.getByTestId('TaskDetails')).toBeInTheDocument();
  });

  test('shows the task status chip in the header', () => {
    // Scope to this render — the beforeEach also mounts a TaskDetailRoute in body.
    const scoped = within(
      renderRoute(buildProps(mockTask, buildPlan('PENDING'))).container,
    );

    // Status uses the shared PlanStatusBadge label (PENDING → "Pending"); it
    // renders in the header and again in the toolbar's status action.
    expect(
      scoped.getAllByTestId('PlanStatusBadge').length,
    ).toBeGreaterThanOrEqual(1);
    expect(scoped.getAllByText('Pending').length).toBeGreaterThanOrEqual(1);
  });

  test('exposes the Details, Output and Hooks tabs, with Artifacts parked', () => {
    expect(
      component.getByRole('tab', { name: /details/i }),
    ).toBeInTheDocument();
    expect(component.getByRole('tab', { name: /output/i })).toBeInTheDocument();
    expect(component.getByRole('tab', { name: /hooks/i })).toBeInTheDocument();
    // Artifacts is parked behind showArtifacts=false.
    expect(component.queryByRole('tab', { name: /artifacts/i })).toBeNull();
  });

  test('switches to the Output tab and shows the empty state', async () => {
    const user = userEvent.setup();
    await user.click(component.getByRole('tab', { name: /output/i }));

    expect(
      await component.findByText('No task output yet'),
    ).toBeInTheDocument();
  });

  test('disables task Mark Complete and Promote when the parent plan run is active', () => {
    const running = within(
      renderRoute(buildProps(mockTask, buildPlan('IN_PROGRESS'))).container,
    );
    const toolbar = within(running.getByTestId('PlanTaskToolbar'));
    expect(
      toolbar.getByRole('button', { name: /mark complete/i }),
    ).toBeDisabled();
    expect(
      toolbar.getByRole('button', { name: /promote to plan/i }),
    ).toBeDisabled();
  });

  test('leaves task actions enabled when the parent plan is not running', () => {
    const idle = within(
      renderRoute(buildProps(mockTask, buildPlan('PENDING'))).container,
    );
    const toolbar = within(idle.getByTestId('PlanTaskToolbar'));
    expect(
      toolbar.getByRole('button', { name: /mark complete/i }),
    ).not.toBeDisabled();
    expect(
      toolbar.getByRole('button', { name: /promote to plan/i }),
    ).not.toBeDisabled();
  });

  describe('for a social plan task', () => {
    test('shows the post review card', () => {
      const scoped = within(
        renderRoute(buildProps(mockTask, null, MOCK_SOCIAL_POST_REVIEW))
          .container,
      );

      expect(scoped.getByTestId('SocialPostReview')).toBeInTheDocument();
      expect(scoped.queryByTestId('social-post-approval-warning')).toBeNull();
    });

    test('warns near the status when the asset would not post', () => {
      const scoped = within(
        renderRoute(
          buildProps(mockTask, null, {
            ...MOCK_SOCIAL_POST_REVIEW,
            media: {
              ...MOCK_RENDERED_IMAGE,
              blocker: { detail: 'rendered earlier', reason: 'stale' },
            },
          }),
        ).container,
      );

      expect(
        scoped.getByTestId('social-post-approval-warning'),
      ).toHaveAttribute('data-reason', 'stale');
    });
  });

  test('shows no post review for a task outside a social plan', () => {
    const scoped = within(renderRoute(buildProps()).container);

    expect(scoped.queryByTestId('SocialPostReview')).toBeNull();
  });
});
