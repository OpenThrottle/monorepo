import type { RenderResult } from '@testing-library/react';
import { render, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { describe, expect, test } from 'vitest';

import { APEX_NAV } from '~/routing/home/data/copy';

import type { ApexNavMenuProps } from '../ApexNavMenu';
import { ApexNavMenu } from '../ApexNavMenu';

const renderMenu = (props: ApexNavMenuProps): RenderResult => {
  const Component = () => {
    return <ApexNavMenu {...props} />;
  };
  const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

  return render(<RoutesStub />);
};

const links = APEX_NAV.links.filter((link) => !link.requiresBlog);

describe('ApexNavMenu Component', () => {
  test('starts closed behind a labelled menu button', () => {
    const component = renderMenu({ links });

    expect(
      component.getByRole('button', { name: APEX_NAV.menu.open }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(component.queryByRole('dialog')).not.toBeInTheDocument();
  });

  describe('when opened', () => {
    test('shows every link and the download CTA in a dialog', async () => {
      const user = userEvent.setup();
      const component = renderMenu({ links });

      await user.click(
        component.getByRole('button', { name: APEX_NAV.menu.open }),
      );

      const dialog = await waitFor(() => component.getByRole('dialog'));
      const nav = within(dialog).getByRole('navigation', {
        name: APEX_NAV.ariaLabel,
      });

      expect(within(nav).getAllByRole('link')).toHaveLength(links.length);
      expect(
        within(dialog).getByRole('link', { name: APEX_NAV.cta.label }),
      ).toHaveAttribute('href', APEX_NAV.cta.href);
    });

    test('closes from the close button', async () => {
      const user = userEvent.setup();
      const component = renderMenu({ links });

      await user.click(
        component.getByRole('button', { name: APEX_NAV.menu.open }),
      );
      await user.click(
        await waitFor(() => {
          return component.getByRole('button', { name: APEX_NAV.menu.close });
        }),
      );

      await waitFor(() => {
        expect(component.queryByRole('dialog')).not.toBeInTheDocument();
      });
    });

    test('closes when an in-page link is chosen', async () => {
      const user = userEvent.setup();
      const component = renderMenu({ links });

      await user.click(
        component.getByRole('button', { name: APEX_NAV.menu.open }),
      );

      const dialog = await waitFor(() => component.getByRole('dialog'));
      const install = within(dialog)
        .getAllByRole('link')
        .find((link) => link.getAttribute('href') === '#install');

      expect(install).toBeDefined();
      await user.click(install ?? dialog);

      await waitFor(() => {
        expect(component.queryByRole('dialog')).not.toBeInTheDocument();
      });
    });
  });
});
