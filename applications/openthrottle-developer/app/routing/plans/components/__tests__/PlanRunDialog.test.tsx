import type { ChatModelOption } from '@openthrottle/react-router-chat';
import { TooltipProvider } from '@openthrottle/react-router-shadcn';
import type { RenderResult } from '@testing-library/react';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  PLAN_RUN_DIALOG_COPY,
  PLAN_RUN_OT_LOOP_COPY,
  PLAN_SCHEDULE_CONFIRM_COPY,
} from '~/routing/plans/data/copy';
import { formatPlanScheduledFor } from '~/routing/plans/utils/formatPlanScheduledFor';

import { buildPlanRunConfigJson } from '../../testing/buildPlanRunConfigJson';
import type { PlanRunDialogProps } from '../PlanRunDialog';
import { PlanRunDialog } from '../PlanRunDialog';

// 2026-11-02 12:00 PST (DST ended 2026-11-01), so a default schedule opens on 1:00 PM PST.
const NOW = new Date('2026-11-02T20:00:00.000Z');

const MODELS: ChatModelOption[] = [
  { groupId: 'claude', id: 'claude|opus', label: 'Opus' },
  { groupId: 'cursor', id: 'cursor', label: 'Cursor' },
];

type SubmittedForm = Record<string, string>;

interface RenderOptions {
  readonly actionResult?: unknown;
  readonly props?: Partial<PlanRunDialogProps>;
}

describe('PlanRunDialog Component', () => {
  let props: PlanRunDialogProps;
  let submitted: SubmittedForm[];

  const renderDialog = async (
    options: RenderOptions = {},
  ): Promise<RenderResult> => {
    props = { ...props, ...options.props };

    // The harness owns `open` so Cancel (onOpenChange(false)) really closes and
    // the outside button can reopen it, which is what an opening caller does.
    const Harness = (): React.ReactElement => {
      const [open, setOpen] = React.useState(props.open);

      return (
        <TooltipProvider>
          <button onClick={() => setOpen(true)} type="button">
            open dialog
          </button>
          <PlanRunDialog
            {...props}
            onOpenChange={(next) => {
              props.onOpenChange(next);
              setOpen(next);
            }}
            open={open}
          />
        </TooltipProvider>
      );
    };
    const RoutesStub = createRoutesStub([
      {
        Component: Harness,
        action: async ({ request }) => {
          const formData = await request.formData();
          submitted.push(
            Object.fromEntries(
              [...formData.entries()].map(([key, value]) => [
                key,
                typeof value === 'string' ? value : '',
              ]),
            ),
          );

          return options.actionResult ?? null;
        },
        path: '/',
      },
    ]);

    const component = render(<RoutesStub />);

    // Let the deferred model list resolve inside act before any assertion.
    await component.findByTestId('PlanRunModelPicker');

    return component;
  };

  const field = (component: RenderResult, name: string): string | null => {
    return (
      component
        .queryByTestId(`PlanRunDialog-field-${name}`)
        ?.getAttribute('value') ?? null
    );
  };

  beforeAll(() => {
    process.env.TZ = 'America/Los_Angeles';
  });

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    submitted = [];
    props = {
      branch: 'feat/run-dialog',
      checkoutId: 'checkout-1',
      mode: 'run',
      models: Promise.resolve(MODELS),
      onOpenChange: vi.fn(),
      onSubmitted: vi.fn(),
      open: true,
      planId: 'plan-1',
      planStatus: 'PENDING',
      repositoryId: '',
      runConfigJson: buildPlanRunConfigJson({
        driver: 'claude',
        effort: 'high',
        model: 'opus',
      }),
      workingDirectory: '',
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('layout', () => {
    test('keeps the title and submit outside the scrolling body, submit inside the form', async () => {
      const component = await renderDialog();

      const body = component.getByTestId('PlanRunDialog-body');
      const submit = component.getByRole('button', { name: 'Run now' });

      expect(body).toContainElement(component.getByRole('tablist'));
      expect(body).toContainElement(
        component.getByTestId('PlanRunDialogSettings-notice'),
      );
      expect(body).not.toContainElement(
        component.getByRole('heading', { level: 2 }),
      );
      expect(body).not.toContainElement(submit);
      expect(submit.closest('form')).toContainElement(body);
    });
  });

  describe('modes', () => {
    test('opens on the mode the caller asked for', async () => {
      const component = await renderDialog({ props: { mode: 'schedule' } });

      expect(component.getByRole('tab', { name: 'Schedule' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(
        component.getByTestId('PlanRunDialogSchedule'),
      ).toBeInTheDocument();
      expect(
        component.getByRole('button', { name: 'Schedule run' }),
      ).toBeEnabled();
    });

    test('switches between Run now and Schedule', async () => {
      const user = userEvent.setup();
      const component = await renderDialog();

      expect(component.queryByTestId('PlanRunDialogSchedule')).toBeNull();
      expect(field(component, 'intent')).toBe('runPlan');
      expect(component.getByRole('button', { name: 'Run now' })).toBeEnabled();

      await user.click(component.getByRole('tab', { name: 'Schedule' }));

      expect(
        component.getByTestId('PlanRunDialogSchedule'),
      ).toBeInTheDocument();
      expect(field(component, 'intent')).toBe('schedulePlanRun');
      expect(
        component.getByRole('button', { name: 'Schedule run' }),
      ).toBeEnabled();

      await user.click(component.getByRole('tab', { name: 'Run now' }));

      expect(component.queryByTestId('PlanRunDialogSchedule')).toBeNull();
      expect(field(component, 'intent')).toBe('runPlan');
    });
  });

  describe('plan settings', () => {
    test('says plainly that model and effort change the plan run config', async () => {
      const component = await renderDialog();

      expect(
        component.getByTestId('PlanRunDialogSettings-notice'),
      ).toHaveTextContent(PLAN_RUN_DIALOG_COPY.planSettingsNotice);
    });

    test('disables effort with the reason on cursor', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        props: {
          runConfigJson: buildPlanRunConfigJson({
            driver: 'cursor',
            model: 'auto',
          }),
        },
      });

      expect(component.getByRole('button', { name: 'Effort' })).toBeDisabled();

      await user.hover(component.getByTestId('PlanRunEffortControl-disabled'));

      expect(await component.findByRole('tooltip')).toHaveTextContent(
        'effort is part of the model you pick',
      );
    });

    test('has no iterations field', async () => {
      const component = await renderDialog();

      expect(component.queryByRole('radio')).not.toBeInTheDocument();
      expect(component.queryByLabelText('Iterations')).not.toBeInTheDocument();
    });
  });

  describe('workspace summary', () => {
    test('is read-only and links to the Configuration tab', async () => {
      const component = await renderDialog();

      expect(
        component.getByTestId('PlanRunDialogWorkspace-branch'),
      ).toHaveTextContent('feat/run-dialog');
      expect(
        component.getByTestId('PlanRunDialogWorkspace').querySelector('input'),
      ).toBeNull();
      expect(
        component.getByTestId('PlanRunDialogWorkspace-link'),
      ).toHaveAttribute('href', expect.stringContaining('tab=configuration'));
    });
  });

  describe('submit gating', () => {
    test('is enabled when branch and checkout are set', async () => {
      const component = await renderDialog();

      expect(component.getByRole('button', { name: 'Run now' })).toBeEnabled();
      expect(
        component.queryByTestId('PlanRunDialog-blocked-reason'),
      ).toBeNull();
    });

    test('is disabled with a named reason when the branch is blank', async () => {
      const component = await renderDialog({ props: { branch: '  ' } });

      expect(component.getByRole('button', { name: 'Run now' })).toBeDisabled();
      expect(
        component.getByTestId('PlanRunDialog-blocked-reason'),
      ).toHaveTextContent('Set the git branch in Configuration');
    });

    test('does not block a monorepo-root run with no checkout', async () => {
      const component = await renderDialog({ props: { checkoutId: '' } });

      expect(component.getByRole('button', { name: 'Run now' })).toBeEnabled();
      expect(
        component.queryByTestId('PlanRunDialog-blocked-reason'),
      ).toBeNull();
    });
  });

  describe('schedule', () => {
    test('echoes the picked instant in local time, in plain language', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({ props: { mode: 'schedule' } });

      expect(
        component.getByTestId('PlanRunDialogSchedule-zone'),
      ).toHaveTextContent('Local time (America/Los_Angeles)');
      expect(
        component.getByTestId('PlanRunDialogSchedule-summary'),
      ).toHaveTextContent('fires 1:00 PM PST, in about 1 hour');

      const time = component.getByLabelText('Time');
      await user.clear(time);
      await user.type(time, '15:00');

      expect(
        component.getByTestId('PlanRunDialogSchedule-summary'),
      ).toHaveTextContent('fires 3:00 PM PST, in about 3 hours');
    });

    test('blocks a past instant client-side', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({ props: { mode: 'schedule' } });
      const time = component.getByLabelText('Time');

      await user.clear(time);
      await user.type(time, '09:00');

      expect(
        component.getByTestId('PlanRunDialogSchedule-error'),
      ).toHaveTextContent('already passed');
      expect(
        component.queryByTestId('PlanRunDialogSchedule-summary'),
      ).toBeNull();
      expect(
        component.getByRole('button', { name: 'Schedule run' }),
      ).toBeDisabled();
    });

    test('blocks an instant more than 30 days out and names the cap', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({ props: { mode: 'schedule' } });

      await user.click(component.getByRole('button', { name: /Nov/ }));
      await user.click(component.getByRole('button', { name: /next month/i }));
      await user.click(
        component.getByRole('button', { name: /December 31st/ }),
      );

      expect(
        component.getByTestId('PlanRunDialogSchedule-error'),
      ).toHaveTextContent('at most 30 days ahead');
      expect(
        component.getByRole('button', { name: 'Schedule run' }),
      ).toBeDisabled();
    });
  });

  describe('form fields', () => {
    test('Run now carries driver, model and effort', async () => {
      const component = await renderDialog();

      expect(field(component, 'driver')).toBe('claude');
      expect(field(component, 'model')).toBe('opus');
      expect(field(component, 'effort')).toBe('high');
      expect(field(component, 'branch')).toBe('feat/run-dialog');
      expect(field(component, 'checkoutId')).toBe('checkout-1');
      expect(field(component, 'scheduledFor')).toBeNull();
    });

    test('Schedule also carries scheduledFor as an ISO instant', async () => {
      const component = await renderDialog({ props: { mode: 'schedule' } });

      expect(field(component, 'intent')).toBe('schedulePlanRun');
      expect(field(component, 'scheduledFor')).toBe('2026-11-02T21:00:00.000Z');
      expect(field(component, 'driver')).toBe('claude');
    });
  });

  describe('OT Loop settings', () => {
    const otLoopConfig = (): string => {
      const stored = JSON.parse(buildPlanRunConfigJson());

      return JSON.stringify({
        ...stored,
        run: {
          ...stored.run,
          maxRetries: 1,
          validationCommands: ['pnpm test'],
        },
      });
    };

    test('always shows the OT Loop fields and posts the OT Loop settings marker', async () => {
      const component = await renderDialog();

      expect(
        component.getByRole('textbox', {
          name: PLAN_RUN_OT_LOOP_COPY.validationLabel,
        }),
      ).toBeInTheDocument();
      expect(field(component, 'otLoopSettings')).toBe('true');
    });

    test('typing the OT Loop fields sends them', async () => {
      const user = userEvent.setup();
      const component = await renderDialog();

      await user.type(
        component.getByRole('textbox', {
          name: PLAN_RUN_OT_LOOP_COPY.validationLabel,
        }),
        'pnpm nx run a:test',
      );
      await user.type(
        component.getByRole('spinbutton', {
          name: PLAN_RUN_OT_LOOP_COPY.maxRetriesLabel,
        }),
        '3',
      );

      expect(field(component, 'otLoopValidationCommands')).toBe(
        'pnpm nx run a:test',
      );
      expect(field(component, 'otLoopMaxRetries')).toBe('3');
    });

    test('opens with the plan values', async () => {
      const component = await renderDialog({
        props: { runConfigJson: otLoopConfig() },
      });

      expect(
        component.getByRole('textbox', {
          name: PLAN_RUN_OT_LOOP_COPY.validationLabel,
        }),
      ).toHaveValue('pnpm test');
      expect(field(component, 'otLoopSettings')).toBe('true');
    });

    test('an out-of-range retry count blocks submit with the reason', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        props: { runConfigJson: otLoopConfig() },
      });

      const retries = component.getByRole('spinbutton', {
        name: PLAN_RUN_OT_LOOP_COPY.maxRetriesLabel,
      });
      await user.type(retries, '9');

      expect(component.getByRole('button', { name: 'Run now' })).toBeDisabled();
      expect(retries).toBeInvalid();
      expect(retries).toHaveAccessibleDescription(
        PLAN_RUN_OT_LOOP_COPY.maxRetriesInvalid(5),
      );
    });

    test('submitting posts the OT Loop fields to the action', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        actionResult: { runPlan: { jobId: 'job-1', planId: 'plan-1' } },
        props: { runConfigJson: otLoopConfig() },
      });

      await user.click(component.getByRole('button', { name: 'Run now' }));

      await waitFor(() => expect(submitted).toHaveLength(1));
      expect(submitted[0]).toMatchObject({
        intent: 'runPlan',
        otLoopMaxRetries: '1',
        otLoopSettings: 'true',
        otLoopValidationCommands: 'pnpm test',
      });
      expect(submitted[0]).not.toHaveProperty('iterations');
    });
  });

  describe('submission', () => {
    test('posts the form, reports success, and closes', async () => {
      const user = userEvent.setup();
      const result = {
        driver: 'claude',
        jobId: 'job-9',
        planId: 'plan-1',
      };
      const component = await renderDialog({
        actionResult: { runPlan: result },
      });

      await user.click(component.getByRole('button', { name: 'Run now' }));

      await waitFor(() =>
        expect(props.onSubmitted).toHaveBeenCalledWith({ mode: 'run', result }),
      );
      expect(props.onOpenChange).toHaveBeenCalledWith(false);
      expect(submitted[0]).toMatchObject({
        branch: 'feat/run-dialog',
        driver: 'claude',
        effort: 'high',
        intent: 'runPlan',
        model: 'opus',
      });
    });

    test('surfaces the action error inline and stays open', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        actionResult: {
          schedulePlanRunError: 'Scheduled time is in the past.',
        },
        props: { mode: 'schedule' },
      });

      await user.click(component.getByRole('button', { name: 'Schedule run' }));

      expect(
        await component.findByTestId('PlanRunDialog-error'),
      ).toHaveTextContent('Scheduled time is in the past.');
      expect(props.onSubmitted).not.toHaveBeenCalled();
      expect(props.onOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('a scheduled plan', () => {
    // 2026-11-03 13:00 PST: tomorrow, inside the 30-day horizon.
    const SCHEDULED_AT = '2026-11-03T21:00:00.000Z';

    test('Run now asks to unschedule first, and posts nothing until yes', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        props: { planStatus: 'SCHEDULED', scheduledRunAt: SCHEDULED_AT },
      });

      await user.click(component.getByRole('button', { name: 'Run now' }));

      expect(component.getByRole('alertdialog')).toHaveAccessibleName(
        PLAN_SCHEDULE_CONFIRM_COPY.runNowTitle(
          formatPlanScheduledFor(SCHEDULED_AT),
        ),
      );
      expect(submitted).toHaveLength(0);
    });

    test('yes posts the run with cancelScheduled and the dialog config', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        props: { planStatus: 'SCHEDULED', scheduledRunAt: SCHEDULED_AT },
      });

      await user.click(component.getByRole('button', { name: 'Run now' }));
      await user.click(
        component.getByRole('button', {
          name: PLAN_SCHEDULE_CONFIRM_COPY.runNowConfirmLabel,
        }),
      );

      await waitFor(() => expect(submitted).toHaveLength(1));
      expect(submitted[0]).toMatchObject({
        branch: 'feat/run-dialog',
        cancelScheduled: 'true',
        driver: 'claude',
        intent: 'runPlan',
        model: 'opus',
      });
    });

    test('keeping it scheduled posts nothing', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        props: { planStatus: 'SCHEDULED', scheduledRunAt: SCHEDULED_AT },
      });

      await user.click(component.getByRole('button', { name: 'Run now' }));
      await user.click(
        component.getByRole('button', {
          name: PLAN_SCHEDULE_CONFIRM_COPY.keepLabel,
        }),
      );

      expect(component.queryByRole('alertdialog')).toBeNull();
      expect(submitted).toHaveLength(0);
    });

    test('Reschedule opens prefilled with the current time, then asks to replace', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        props: {
          mode: 'schedule',
          planStatus: 'SCHEDULED',
          scheduledRunAt: SCHEDULED_AT,
        },
      });

      expect(component.getByLabelText('Time')).toHaveValue('13:00');
      expect(field(component, 'scheduledFor')).toBe(SCHEDULED_AT);

      await user.click(component.getByRole('button', { name: 'Schedule run' }));

      expect(component.getByRole('alertdialog')).toHaveAccessibleName(
        PLAN_SCHEDULE_CONFIRM_COPY.replaceTitle(
          formatPlanScheduledFor(SCHEDULED_AT),
        ),
      );
      expect(submitted).toHaveLength(0);

      await user.click(
        component.getByRole('button', {
          name: PLAN_SCHEDULE_CONFIRM_COPY.replaceConfirmLabel,
        }),
      );

      await waitFor(() => expect(submitted).toHaveLength(1));
      expect(submitted[0]).toMatchObject({
        intent: 'schedulePlanRun',
        replaceScheduled: 'true',
        scheduledFor: SCHEDULED_AT,
      });
    });

    test('a server PLAN_ALREADY_SCHEDULED opens the confirm for a page that did not know', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        actionResult: {
          runPlanConflict: {
            code: 'PLAN_ALREADY_SCHEDULED',
            planRunId: 'run-1',
            scheduledFor: SCHEDULED_AT,
          },
        },
      });

      await user.click(component.getByRole('button', { name: 'Run now' }));

      expect(await component.findByRole('alertdialog')).toHaveAccessibleName(
        PLAN_SCHEDULE_CONFIRM_COPY.runNowTitle(
          formatPlanScheduledFor(SCHEDULED_AT),
        ),
      );
      expect(component.queryByTestId('PlanRunDialog-error')).toBeNull();

      await user.click(
        component.getByRole('button', {
          name: PLAN_SCHEDULE_CONFIRM_COPY.runNowConfirmLabel,
        }),
      );

      await waitFor(() => expect(submitted).toHaveLength(2));
      expect(submitted[0]).not.toHaveProperty('cancelScheduled');
      expect(submitted[1]).toMatchObject({ cancelScheduled: 'true' });
    });

    test('a server PLAN_ALREADY_SCHEDULED on Schedule opens the replace confirm', async () => {
      const user = userEvent.setup();
      const component = await renderDialog({
        actionResult: {
          schedulePlanRunConflict: {
            code: 'PLAN_ALREADY_SCHEDULED',
            planRunId: 'run-1',
            scheduledFor: SCHEDULED_AT,
          },
        },
        props: { mode: 'schedule' },
      });

      await user.click(component.getByRole('button', { name: 'Schedule run' }));

      expect(
        await component.findByRole('button', {
          name: PLAN_SCHEDULE_CONFIRM_COPY.replaceConfirmLabel,
        }),
      ).toBeInTheDocument();
    });

    test.each(['BLOCKED', 'IN_PROGRESS'])(
      'Schedule is blocked with a reason for a %s plan',
      async (planStatus) => {
        const component = await renderDialog({
          props: { mode: 'schedule', planStatus },
        });

        expect(
          component.getByRole('button', { name: 'Schedule run' }),
        ).toBeDisabled();
        expect(
          component.getByTestId('PlanRunDialog-blocked-reason'),
        ).toBeInTheDocument();
      },
    );
  });
});
