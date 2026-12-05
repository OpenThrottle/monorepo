import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test } from 'vitest';

import type { ScheduledJobCardFragment } from '~/__generated__/graphql';
import {
  SCHEDULE_CADENCE_COPY,
  SCHEDULE_COPY,
} from '~/routing/schedule/data/copy';

import type { ScheduleTableProps } from '../ScheduleTable';
import { ScheduleTable } from '../ScheduleTable';

const job = (
  overrides: Partial<ScheduledJobCardFragment> = {},
): ScheduledJobCardFragment => {
  return {
    allowedCommands: [],
    approvalState: 'not_required',
    createdVia: 'ui',
    cronPattern: '0 9 * * *',
    driverId: 'claude',
    enabled: true,
    id: 'job-1',
    intervalMs: null,
    lastRunAt: null,
    model: 'opus',
    name: 'Nightly digest',
    nextRunAt: '2026-08-13T09:00:00.000Z',
    repository: null,
    repositoryCheckoutId: null,
    runAt: null,
    scheduleKind: 'cron',
    timezone: 'UTC',
    updatedAt: '2026-08-12T00:00:00.000Z',
    ...overrides,
  };
};

describe('ScheduleTable Component', () => {
  let component: RenderResult;
  let props: ScheduleTableProps;

  beforeEach(() => {
    props = { jobs: [job()] };
  });

  const renderTable = (): RenderResult => {
    const Component = () => {
      return <ScheduleTable {...props} />;
    };
    const RoutesStub = createRoutesStub([{ Component, path: '/' }]);
    return render(<RoutesStub />);
  };

  test('renders the table with a link to the job detail page', () => {
    component = renderTable();

    expect(component.getByTestId('ScheduleTable')).toBeInTheDocument();
    const link = component.getByRole('link', { name: 'Nightly digest' });
    expect(link).toHaveAttribute('href', '/schedule/job-1');
  });

  test('renders the driver id and model', () => {
    component = renderTable();

    expect(component.getByText('claude')).toBeInTheDocument();
    expect(component.getByText('opus')).toBeInTheDocument();
  });

  test('falls back to auto when the job has no model', () => {
    props = { jobs: [job({ model: null })] };
    component = renderTable();

    expect(component.getByText('auto')).toBeInTheDocument();
  });

  test('renders the cron pattern and timezone', () => {
    component = renderTable();

    expect(
      component.getByText(SCHEDULE_CADENCE_COPY.cron('0 9 * * *', 'UTC')),
    ).toBeInTheDocument();
  });

  test('renders an interval schedule as its cadence', () => {
    props = {
      jobs: [
        job({
          cronPattern: null,
          intervalMs: 30 * 60_000,
          repository: null,
          repositoryCheckoutId: null,
          runAt: null,
          scheduleKind: 'interval',
        }),
      ],
    };
    component = renderTable();

    expect(
      component.getByText(SCHEDULE_CADENCE_COPY.interval(30)),
    ).toBeInTheDocument();
  });

  test('renders an Enabled badge when the job is enabled', () => {
    component = renderTable();

    expect(component.getByText('Enabled')).toBeInTheDocument();
  });

  test('renders a Disabled badge when the job is disabled', () => {
    props = { jobs: [job({ enabled: false })] };
    component = renderTable();

    expect(component.getByText('Disabled')).toBeInTheDocument();
  });

  test('shows no running badge for a schedule with nothing in flight', () => {
    props = { inFlightByJob: {}, jobs: [job()] };
    component = renderTable();

    expect(
      component.queryByText(SCHEDULE_COPY.tableRunningBadge),
    ).not.toBeInTheDocument();
  });

  test('shows a running badge for a schedule with one run in flight', () => {
    props = { inFlightByJob: { 'job-1': 1 }, jobs: [job()] };
    component = renderTable();

    expect(
      component.getByText(SCHEDULE_COPY.tableRunningBadge),
    ).toBeInTheDocument();
  });

  test('counts concurrent runs of the same schedule in the badge', () => {
    props = { inFlightByJob: { 'job-1': 3 }, jobs: [job()] };
    component = renderTable();

    expect(component.getByText(/×3/)).toBeInTheDocument();
  });

  test('ignores in-flight counts for schedules not on screen', () => {
    props = { inFlightByJob: { 'other-job': 2 }, jobs: [job()] };
    component = renderTable();

    expect(
      component.queryByText(SCHEDULE_COPY.tableRunningBadge),
    ).not.toBeInTheDocument();
  });

  test('shows both signals for a disabled schedule with a manual run in flight', () => {
    props = {
      inFlightByJob: { 'job-1': 1 },
      jobs: [job({ enabled: false })],
    };
    component = renderTable();

    expect(component.getByText('Disabled')).toBeInTheDocument();
    expect(
      component.getByText(SCHEDULE_COPY.tableRunningBadge),
    ).toBeInTheDocument();
  });
});
