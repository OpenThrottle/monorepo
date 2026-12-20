import type { RenderResult } from '@testing-library/react';
import { render, within } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { APEX_NAV } from '~/routing/home/data/copy';

const isBlogEnabled = vi.fn();

vi.mock('~/global/utils/blog-enabled', () => ({ isBlogEnabled }));

const { ApexNav } = await import('../ApexNav');

const renderNav = (): RenderResult => {
  const Component = () => {
    return <ApexNav />;
  };
  const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

  return render(<RoutesStub />);
};

const getPrimaryNav = (component: RenderResult): HTMLElement => {
  return component.getByRole('navigation', { name: APEX_NAV.ariaLabel });
};

describe('ApexNav Component', () => {
  beforeEach(() => {
    isBlogEnabled.mockReset();
    isBlogEnabled.mockReturnValue(false);
  });

  test('renders a banner with the home logo link', () => {
    const component = renderNav();

    expect(component.getByRole('banner')).toBeInTheDocument();
    expect(
      component.getByRole('link', { name: APEX_NAV.homeLabel }),
    ).toHaveAttribute('href', '#top');
  });

  test('links the in-page sections by anchor', () => {
    const component = renderNav();
    const nav = getPrimaryNav(component);
    const hrefs = within(nav)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));

    expect(hrefs).toEqual(
      expect.arrayContaining(['#install', '#product', '#faq']),
    );
  });

  test('opens GitHub in a new tab', () => {
    const component = renderNav();
    const github = within(getPrimaryNav(component))
      .getAllByRole('link')
      .find((link) => link.getAttribute('target') === '_blank');

    expect(github).toHaveAttribute('rel', 'noreferrer');
  });

  // test('sends the CTA to the download route', () => {
  //   const component = renderNav();
  //
  //   expect(component.getByTestId('ApexNavCta')).toHaveAttribute(
  //     'href',
  //     APEX_NAV.cta.href,
  //   );
  // });

  describe('Blog link', () => {
    test('is hidden while the blog switch is off', () => {
      const component = renderNav();
      const hrefs = within(getPrimaryNav(component))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));

      expect(hrefs).not.toContain('/blog');
    });

    test('links to /blog when the blog switch is on', () => {
      isBlogEnabled.mockReturnValue(true);

      const component = renderNav();
      const hrefs = within(getPrimaryNav(component))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));

      expect(hrefs).toContain('/blog');
    });
  });
});
