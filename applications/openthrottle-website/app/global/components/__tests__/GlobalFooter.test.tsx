import { render, within } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { GLOBAL_FOOTER } from '../../data/copy';
import type { GlobalFooterProps } from '../GlobalFooter';

const isBlogEnabled = vi.fn();

vi.mock('~/global/utils/blog-enabled', () => ({ isBlogEnabled }));

const { GlobalFooter } = await import('../GlobalFooter');

const renderFooter = (props: GlobalFooterProps = {}) => {
  const Component = () => {
    return <GlobalFooter {...props} />;
  };
  const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

  return render(<RoutesStub />);
};

describe('GlobalFooter Component', () => {
  beforeEach(() => {
    isBlogEnabled.mockReset();
    isBlogEnabled.mockReturnValue(false);
  });

  test('renders a contentinfo landmark with the home logo link', () => {
    const component = renderFooter();

    expect(component.getByRole('contentinfo')).toBeInTheDocument();
    expect(
      component.getByRole('link', { name: GLOBAL_FOOTER.homeLabel }),
    ).toHaveAttribute('href', '/');
  });

  test('links Docs and GitHub out in a new tab', () => {
    const { docsLink, githubLink } = GLOBAL_FOOTER;
    const component = renderFooter();
    const nav = component.getByRole('navigation', {
      name: GLOBAL_FOOTER.navAriaLabel,
    });

    [docsLink, githubLink].forEach((expected) => {
      const link = within(nav).getByRole('link', { name: expected.label });

      expect(link).toHaveAttribute('href', expected.href);
      expect(link).toHaveAttribute('target', '_blank');
    });
  });

  test('passes the caller className through', () => {
    const component = renderFooter({ className: 'bg-transparent' });

    expect(component.getByTestId('GlobalFooter')).toHaveClass('bg-transparent');
  });

  describe('Version', () => {
    test('shows the app version injected from package.json', () => {
      const component = renderFooter();

      expect(component.getByTestId('GlobalFooterVersion')).toHaveTextContent(
        `${GLOBAL_FOOTER.versionLabel} ${__APP_VERSION__}`,
      );
    });
  });

  describe('Blog link', () => {
    test('is hidden while the blog switch is off', () => {
      const component = renderFooter();

      expect(
        component.queryByRole('link', { name: GLOBAL_FOOTER.blogLink.label }),
      ).not.toBeInTheDocument();
    });

    test('links to /blog when the blog switch is on', () => {
      isBlogEnabled.mockReturnValue(true);

      const component = renderFooter();

      expect(
        component.getByRole('link', { name: GLOBAL_FOOTER.blogLink.label }),
      ).toHaveAttribute('href', GLOBAL_FOOTER.blogLink.href);
    });
  });

  test('links to the public sponsors page', () => {
    const { sponsorLink } = GLOBAL_FOOTER;
    const component = renderFooter();
    const link = component.getByRole('link', { name: sponsorLink.label });

    expect(link).toHaveAttribute('href', sponsorLink.href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(
      component.getByText(sponsorLink.prompt, { exact: false }),
    ).toBeInTheDocument();
  });
});
