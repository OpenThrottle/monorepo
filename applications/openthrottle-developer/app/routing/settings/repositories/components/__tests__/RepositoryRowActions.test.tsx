import type { RenderResult } from '@testing-library/react';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test } from 'vitest';

import { WORKSPACE_FOLDERS_COPY } from '~/routing/settings/data/copy';
import {
  MISSING_WORKTREES_COPY,
  REMOVE_PLAN_RUN_WORKTREE_COPY,
  REPOSITORIES_ROW_ACTIONS_COPY,
} from '~/routing/settings/repositories/data/copy';
import {
  mockCheckout,
  mockDiscoveredWorktree,
  mockMissingCheckout,
  mockRepository,
} from '~/routing/settings/repositories/testing/mock-repositories';
import { buildRepositoryRows } from '~/routing/settings/repositories/utils/rows';

import type { RepositoryRowActionsProps } from '../RepositoryRowActions';
import { RepositoryRowActions } from '../RepositoryRowActions';

const [row] = buildRepositoryRows([
  mockRepository({
    checkouts: [mockCheckout({ displayName: 'openthrottle', id: 'primary-1' })],
    id: 'repo-1',
    name: 'monorepo',
  }),
]);

if (row === undefined) {
  throw new Error('expected a repository row');
}

const menuLabel = `${REPOSITORIES_ROW_ACTIONS_COPY.menuAriaLabelPrefix} openthrottle`;

const [worktreeParent] = buildRepositoryRows(
  [
    mockRepository({
      checkouts: [mockCheckout({ id: 'primary-1' })],
      id: 'repo-1',
    }),
  ],
  [
    mockDiscoveredWorktree({
      name: 'wt-a',
      path: '/Users/dev/Development/openthrottle-worktrees/wt-a',
    }),
  ],
);

if (worktreeParent === undefined) {
  throw new Error('expected a worktree parent row');
}

const unregisteredRow = worktreeParent.children?.[0];
if (unregisteredRow === undefined) {
  throw new Error('expected an unregistered worktree child row');
}

const worktreeMenuLabel = `${REPOSITORIES_ROW_ACTIONS_COPY.worktreeMenuAriaLabelPrefix} wt-a`;

/**
 * @description Single render helper for the whole file — one component declaration, reused by
 * every suite here. `gate` keeps a submission in flight when a test needs to observe
 * the pending state.
 */
const renderRowActions = (options: {
  readonly gate?: Promise<void>;
  readonly props: RepositoryRowActionsProps;
  readonly submitted: FormData[];
}): RenderResult => {
  const Component = () => {
    return <RepositoryRowActions {...options.props} />;
  };
  const RoutesStub = createRoutesStub([
    {
      Component,
      action: async ({ request }) => {
        options.submitted.push(await request.formData());
        await options.gate;

        return null;
      },
      path: '/',
    },
  ]);

  return render(<RoutesStub />);
};

describe('RepositoryRowActions Component', () => {
  let component: RenderResult;
  let props: RepositoryRowActionsProps;
  let submitted: FormData[];
  /** Resolved before the stub action returns; a pending promise keeps a submission in flight. */
  let actionGate: Promise<void>;

  const renderActions = (): RenderResult => {
    component?.unmount();

    return renderRowActions({ gate: actionGate, props, submitted });
  };

  const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(component.getByRole('button', { name: menuLabel }));
  };

  beforeEach(() => {
    props = { row };
    submitted = [];
    actionGate = Promise.resolve();

    component = renderActions();
  });

  test('renders a single actions trigger naming the checkout', () => {
    expect(
      component.getByTestId('RepositoryRowActions-primary-1'),
    ).toBeInTheDocument();
    expect(
      component.getByRole('button', { name: menuLabel }),
    ).toBeInTheDocument();
  });

  test('submits the refreshCheckout intent with the checkout id', async () => {
    const user = userEvent.setup();
    await openMenu(user);

    await user.click(
      component.getByRole('menuitem', {
        name: WORKSPACE_FOLDERS_COPY.refreshButton,
      }),
    );

    await waitFor(() => expect(submitted).toHaveLength(1));
    expect(submitted[0]?.get('intent')).toBe('refreshCheckout');
    expect(submitted[0]?.get('id')).toBe('primary-1');
  });

  test('submits applyEditorConfig with the checkout id under repositoryId', async () => {
    const user = userEvent.setup();
    await openMenu(user);

    await user.click(
      component.getByRole('menuitem', {
        name: WORKSPACE_FOLDERS_COPY.applyEditorConfigButton,
      }),
    );

    await waitFor(() => expect(submitted).toHaveLength(1));
    expect(submitted[0]?.get('intent')).toBe('applyEditorConfig');
    expect(submitted[0]?.get('repositoryId')).toBe('primary-1');
  });

  test('asks for confirmation before removing, then submits deleteRepo', async () => {
    const user = userEvent.setup();
    await openMenu(user);

    await user.click(
      component.getByRole('menuitem', {
        name: WORKSPACE_FOLDERS_COPY.removeButton,
      }),
    );

    expect(
      await component.findByText(REPOSITORIES_ROW_ACTIONS_COPY.removeTitle),
    ).toBeInTheDocument();
    expect(submitted).toHaveLength(0);

    await user.click(
      component.getByRole('button', {
        name: REPOSITORIES_ROW_ACTIONS_COPY.removeConfirmButton,
      }),
    );

    await waitFor(() => expect(submitted).toHaveLength(1));
    expect(submitted[0]?.get('intent')).toBe('deleteRepo');
    expect(submitted[0]?.get('id')).toBe('primary-1');
  });

  test('cancelling the confirmation submits nothing', async () => {
    const user = userEvent.setup();
    await openMenu(user);

    await user.click(
      component.getByRole('menuitem', {
        name: WORKSPACE_FOLDERS_COPY.removeButton,
      }),
    );
    await user.click(
      await component.findByRole('button', {
        name: REPOSITORIES_ROW_ACTIONS_COPY.cancelButton,
      }),
    );

    expect(submitted).toHaveLength(0);
  });

  test('disables refresh while that checkout is refreshing', async () => {
    const user = userEvent.setup();
    let releaseAction: () => void = () => {
      return undefined;
    };
    actionGate = new Promise<void>((resolve) => {
      releaseAction = resolve;
    });

    component = renderActions();

    await openMenu(user);
    await user.click(
      component.getByRole('menuitem', {
        name: WORKSPACE_FOLDERS_COPY.refreshButton,
      }),
    );
    await openMenu(user);

    expect(
      await component.findByRole('menuitem', {
        name: REPOSITORIES_ROW_ACTIONS_COPY.refreshingLabel,
      }),
    ).toBeDisabled();

    releaseAction();
  });
});

describe('RepositoryRowActions for an unregistered worktree', () => {
  let component: RenderResult;
  let submitted: FormData[];

  beforeEach(() => {
    component?.unmount();
    submitted = [];
    component = renderRowActions({
      props: { row: unregisteredRow },
      submitted,
    });
  });

  test('names the menu after the worktree, keyed by its row id', () => {
    expect(
      component.getByTestId(
        'RepositoryRowActions-worktree:/Users/dev/Development/openthrottle-worktrees/wt-a',
      ),
    ).toBeInTheDocument();
    expect(
      component.getByRole('button', { name: worktreeMenuLabel }),
    ).toBeInTheDocument();
  });

  test('registers the worktree by posting addFolder with its on-disk path', async () => {
    const user = userEvent.setup();

    await user.click(
      component.getByRole('button', { name: worktreeMenuLabel }),
    );
    await user.click(
      component.getByRole('menuitem', {
        name: REPOSITORIES_ROW_ACTIONS_COPY.registerWorktreeLabel,
      }),
    );

    await waitFor(() => {
      expect(submitted).toHaveLength(1);
    });
    expect(submitted[0]?.get('intent')).toBe('addFolder');
    expect(submitted[0]?.get('path')).toBe(
      '/Users/dev/Development/openthrottle-worktrees/wt-a',
    );
  });

  test('offers registration ONLY — never a destructive worktree action', async () => {
    const user = userEvent.setup();

    await user.click(
      component.getByRole('button', { name: worktreeMenuLabel }),
    );

    expect(
      component.getByRole('menuitem', {
        name: REPOSITORIES_ROW_ACTIONS_COPY.registerWorktreeLabel,
      }),
    ).toBeInTheDocument();
    expect(
      component.queryByRole('menuitem', {
        name: WORKSPACE_FOLDERS_COPY.removeButton,
      }),
    ).toBeNull();
    expect(
      component.queryByRole('menuitem', {
        name: WORKSPACE_FOLDERS_COPY.refreshButton,
      }),
    ).toBeNull();
  });
});

describe('RepositoryRowActions on a registered row', () => {
  test('does not offer the register action', async () => {
    const user = userEvent.setup();
    const component = renderRowActions({ props: { row }, submitted: [] });

    await user.click(component.getByRole('button', { name: menuLabel }));

    expect(
      component.queryByRole('menuitem', {
        name: REPOSITORIES_ROW_ACTIONS_COPY.registerWorktreeLabel,
      }),
    ).toBeNull();
  });
});

describe('RepositoryRowActions for a registered worktree missing from disk', () => {
  const [parent] = buildRepositoryRows(
    [
      mockRepository({
        checkouts: [
          mockCheckout({ id: 'primary-1' }),
          mockCheckout({
            displayName: 'wt-gone',
            id: 'worktree-1',
            kind: 'worktree',
          }),
        ],
        id: 'repo-1',
      }),
    ],
    [],
    [],
    [mockMissingCheckout({ checkoutId: 'worktree-1' })],
  );
  const missingRow = parent?.children?.[0];
  const missingMenuLabel = `${REPOSITORIES_ROW_ACTIONS_COPY.worktreeMenuAriaLabelPrefix} wt-gone`;

  test('offers only Remove record, and confirms before pruning that one id', async () => {
    if (missingRow === undefined) throw new Error('expected a missing row');
    const submitted: FormData[] = [];
    const user = userEvent.setup();
    const component = renderRowActions({
      props: { row: missingRow },
      submitted,
    });

    await user.click(component.getByRole('button', { name: missingMenuLabel }));

    expect(component.getAllByRole('menuitem')).toHaveLength(1);
    await user.click(
      component.getByRole('menuitem', {
        name: MISSING_WORKTREES_COPY.removeRecordLabel,
      }),
    );
    expect(submitted).toHaveLength(0);

    await user.click(
      await component.findByRole('button', {
        name: MISSING_WORKTREES_COPY.removeRecordConfirm,
      }),
    );

    await waitFor(() => expect(submitted).toHaveLength(1));
    expect(submitted[0]?.get('intent')).toBe('pruneWorktreeCheckouts');
    expect(submitted[0]?.get('checkoutIds')).toBe('worktree-1');
  });
});

describe('RepositoryRowActions for a registered plan-run worktree', () => {
  const PLAN_PATH = `/Users/dev/.openthrottle/worktrees/acme/monorepo/plan-c34e018b`;

  const planRunRow = (safeToRemove: boolean) => {
    const [parent] = buildRepositoryRows(
      [
        mockRepository({
          checkouts: [
            mockCheckout({ id: 'primary-1' }),
            mockCheckout({
              displayName: 'plan-c34e018b',
              filesystemPath: PLAN_PATH,
              id: 'worktree-plan',
              kind: 'worktree',
            }),
          ],
          id: 'repo-1',
        }),
      ],
      [
        mockDiscoveredWorktree({
          checkoutId: 'worktree-plan',
          name: 'plan-c34e018b',
          path: PLAN_PATH,
          safeToRemove,
        }),
      ],
    );
    const child = parent?.children?.[0];
    if (child === undefined) {
      throw new Error('expected a plan-run worktree row');
    }
    return child;
  };
  const planMenuLabel = `${REPOSITORIES_ROW_ACTIONS_COPY.menuAriaLabelPrefix} plan-c34e018b`;

  describe('when the server says it is safe to remove', () => {
    test('confirms with the path and the kept branch, then posts the checkout id', async () => {
      const submitted: FormData[] = [];
      const user = userEvent.setup();
      const component = renderRowActions({
        props: { row: planRunRow(true) },
        submitted,
      });

      await user.click(component.getByRole('button', { name: planMenuLabel }));
      await user.click(
        component.getByRole('menuitem', {
          name: REMOVE_PLAN_RUN_WORKTREE_COPY.label,
        }),
      );
      expect(submitted).toHaveLength(0);

      const dialog = await component.findByRole('alertdialog');
      expect(dialog).toHaveTextContent(PLAN_PATH);
      expect(dialog).toHaveTextContent(
        REMOVE_PLAN_RUN_WORKTREE_COPY.descriptionBranch(
          'openthrottle/plan-c34e018b',
        ),
      );

      await user.click(
        await component.findByRole('button', {
          name: REMOVE_PLAN_RUN_WORKTREE_COPY.confirm,
        }),
      );

      await waitFor(() => expect(submitted).toHaveLength(1));
      expect(submitted[0]?.get('intent')).toBe('removePlanRunWorktree');
      expect(submitted[0]?.get('checkoutId')).toBe('worktree-plan');
    });
  });

  describe('when a guard would keep it', () => {
    test('does not offer Remove worktree', async () => {
      const user = userEvent.setup();
      const component = renderRowActions({
        props: { row: planRunRow(false) },
        submitted: [],
      });

      await user.click(component.getByRole('button', { name: planMenuLabel }));

      expect(
        component.queryByRole('menuitem', {
          name: REMOVE_PLAN_RUN_WORKTREE_COPY.label,
        }),
      ).toBeNull();
    });
  });
});
