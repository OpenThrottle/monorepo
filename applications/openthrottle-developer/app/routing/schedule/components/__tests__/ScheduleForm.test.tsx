import {
  CRON_EXPRESSION_COPY,
  CRON_PRESETS,
} from '@openthrottle/react-router-shadcn';
import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test } from 'vitest';

import type { ScheduledJobDetailFragment } from '~/__generated__/graphql';
import { SCHEDULE_COPY } from '~/routing/schedule/data/copy';

import type { ScheduleFormProps } from '../ScheduleForm';
import { ScheduleForm } from '../ScheduleForm';

const ScheduleListStub = (): React.ReactElement => {
  return <p>Schedule list</p>;
};

const renderForm = (formProps: ScheduleFormProps): RenderResult => {
  // eslint-disable-next-line react/no-multi-comp -- test-local wrapper component
  const Component = () => {
    return <ScheduleForm {...formProps} />;
  };
  const RoutesStub = createRoutesStub([
    { Component, path: '/' },
    { Component: ScheduleListStub, path: '/schedule' },
  ]);

  return render(<RoutesStub />);
};

describe('ScheduleForm Component', () => {
  let component: RenderResult;

  describe('create mode', () => {
    beforeEach(() => {
      component = renderForm({ action: 'create' });
    });

    test('renders the form with blank fields and a Create button', () => {
      expect(component.getByTestId('ScheduleForm')).toBeInTheDocument();
      expect(component.getByLabelText('Name')).toHaveValue('');
      expect(component.getByLabelText('Prompt')).toHaveValue('');
      expect(
        component.getByRole('button', { name: 'Create schedule' }),
      ).toBeInTheDocument();
    });

    test('renders a Cancel link back to /schedule', () => {
      expect(component.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
        'href',
        '/schedule',
      );
    });

    test('defaults Enabled to checked', () => {
      expect(component.getByLabelText('Enabled')).toBeChecked();
    });

    test('renders the repository field, defaulting to the workspace root', () => {
      expect(
        component.getByTestId('ScheduleRepositoryField'),
      ).toBeInTheDocument();
      expect(
        component.getByText(SCHEDULE_COPY.repositoryEmptyState),
      ).toBeInTheDocument();
    });

    test('renders the picker when repositories are passed', () => {
      const withRepos = renderForm({
        action: 'create',
        repositories: [
          {
            displayName: 'monorepo',
            filesystemPath: '/repos/monorepo',
            id: 'checkout-1',
          },
        ],
      });

      expect(
        withRepos.getByRole('combobox', {
          name: SCHEDULE_COPY.repositoryLabel,
        }),
      ).toHaveTextContent(SCHEDULE_COPY.repositoryNoneOption);
    });

    test('renders no error alert when no error is passed', () => {
      expect(component.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('renders the cron control blank, with a hint rather than an error', () => {
      expect(component.getByTestId('InputCronExpression')).toBeInTheDocument();
      expect(component.getByLabelText(SCHEDULE_COPY.cronLabel)).toHaveValue('');
      expect(
        component.getByText(CRON_EXPRESSION_COPY.emptyHint),
      ).toBeInTheDocument();
    });

    test('submits the cron control under the cronPattern name', () => {
      expect(component.getByLabelText(SCHEDULE_COPY.cronLabel)).toHaveAttribute(
        'name',
        'cronPattern',
      );
    });

    test('fills the cron field from a preset', async () => {
      const user = userEvent.setup();
      const preset = CRON_PRESETS[0];
      if (preset === undefined) {
        throw new Error('expected a cron preset');
      }

      await user.click(
        component.getByRole('button', {
          name: CRON_EXPRESSION_COPY.presetsTrigger,
        }),
      );
      await user.click(component.getByRole('menuitem', { name: preset.label }));

      expect(component.getByLabelText(SCHEDULE_COPY.cronLabel)).toHaveValue(
        preset.value,
      );
    });
  });

  describe('update mode', () => {
    const job: ScheduledJobDetailFragment = {
      allowedCommands: [],
      approvalState: 'not_required',
      createdAt: '2026-08-01T00:00:00.000Z',
      createdVia: 'ui',
      cronPattern: '0 9 * * *',
      cwd: '/repo',
      driverId: 'claude',
      enabled: false,
      id: 'job-1',
      intervalMs: null,
      lastRunAt: null,
      misfirePolicy: 'catch_up_once',
      misfireThresholdMs: 1_800_000,
      model: 'opus',
      name: 'Nightly audit',
      nextRunAt: null,
      prompt: 'Audit dependencies.',
      repository: null,
      repositoryCheckoutId: null,
      runAt: null,
      scheduleKind: 'cron',
      settingsJson: '{}',
      timeoutMs: 900000,
      timezone: 'America/Los_Angeles',
      updatedAt: '2026-08-01T00:00:00.000Z',
    };

    beforeEach(() => {
      component = renderForm({ action: 'update', job });
    });

    test('pre-fills fields from the job and shows Save changes', () => {
      expect(component.getByLabelText('Name')).toHaveValue('Nightly audit');
      expect(component.getByLabelText('Prompt')).toHaveValue(
        'Audit dependencies.',
      );
      expect(component.getByLabelText('Model (optional)')).toHaveValue('opus');
      expect(component.getByLabelText(SCHEDULE_COPY.cronLabel)).toHaveValue(
        '0 9 * * *',
      );
      expect(component.getByLabelText('Timezone (optional)')).toHaveValue(
        'America/Los_Angeles',
      );
      expect(
        component.getByLabelText(SCHEDULE_COPY.misfireThresholdLabel),
      ).toHaveValue(30);
      expect(
        component.getByRole('button', { name: 'Save changes' }),
      ).toBeInTheDocument();
    });

    test('describes the pre-filled cron pattern in English', () => {
      expect(component.getByLabelText(SCHEDULE_COPY.cronLabel)).toHaveValue(
        '0 9 * * *',
      );
      expect(component.getByText(/at 09:00/i)).toBeInTheDocument();
      expect(
        component.queryByText(CRON_EXPRESSION_COPY.invalid),
      ).not.toBeInTheDocument();
    });

    test('reflects the job disabled state', () => {
      expect(component.getByLabelText('Enabled')).not.toBeChecked();
    });

    test('blanks the settings JSON field when it is the empty-object default', () => {
      expect(component.getByLabelText('Settings JSON (optional)')).toHaveValue(
        '',
      );
    });
  });

  test('surfaces an action-level error', () => {
    component = renderForm({ action: 'create', error: 'Invalid cron.' });

    expect(component.getByRole('alert')).toHaveTextContent('Invalid cron.');
  });

  describe('workspace-MCP advisory', () => {
    const AGENTS = [
      { attachesWorkspaceMcp: true, driver: 'cursor' },
      { attachesWorkspaceMcp: false, driver: 'codex' },
    ];

    test('reacts to the provider select, so the advisory tracks the real choice', async () => {
      const user = userEvent.setup();
      const form = renderForm({ action: 'create', agentClis: AGENTS });

      // Default selection is the first driver id (claude), absent from AGENTS -> unverifiable.
      expect(form.getByTestId('ScheduleMcpWarning').textContent).toContain(
        'could not be verified',
      );

      await user.selectOptions(form.getByLabelText('Provider'), 'cursor');
      expect(form.queryByTestId('ScheduleMcpWarning')).toBeNull();

      await user.selectOptions(form.getByLabelText('Provider'), 'codex');
      expect(form.getByTestId('ScheduleMcpWarning').textContent).toContain(
        'cannot reach',
      );
    });

    test('never blocks submission — the submit button stays enabled while warning', () => {
      const codexJob: ScheduledJobDetailFragment = {
        allowedCommands: [],
        approvalState: 'not_required',
        createdAt: '2026-08-01T00:00:00.000Z',
        createdVia: 'ui',
        cronPattern: '0 9 * * *',
        cwd: null,
        driverId: 'codex',
        enabled: true,
        id: 'job-codex',
        intervalMs: null,
        lastRunAt: null,
        misfirePolicy: 'skip',
        misfireThresholdMs: 600_000,
        model: null,
        name: 'Codex job',
        nextRunAt: null,
        prompt: 'File findings in OpenThrottle.',
        repository: null,
        repositoryCheckoutId: null,
        runAt: null,
        scheduleKind: 'cron',
        settingsJson: '{}',
        timeoutMs: null,
        timezone: null,
        updatedAt: '2026-08-01T00:00:00.000Z',
      };

      const form = renderForm({
        action: 'update',
        agentClis: AGENTS,
        job: codexJob,
      });

      expect(form.getByTestId('ScheduleMcpWarning')).toBeInTheDocument();
      expect(form.getByRole('button', { name: /save changes/i })).toBeEnabled();
    });
  });
});
