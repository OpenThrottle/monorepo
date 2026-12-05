import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { BRAND_MARK_PATHS } from '~/global/data/brand-mark';
import { BRAND_LOGO } from '~/global/data/copy';

import type { BrandLogoProps } from '../BrandLogo';
import { BrandLogo } from '../BrandLogo';

const renderLogo = (props: BrandLogoProps): RenderResult => {
  return render(<BrandLogo {...props} />);
};

describe('BrandLogo Component', () => {
  describe('with the wordmark', () => {
    test('hides the mark from assistive tech and shows the wordmark text', () => {
      const component = renderLogo({ withWordmark: true });
      const mark = component.getByTestId('BrandLogoMark');

      expect(mark).toHaveAttribute('aria-hidden', 'true');
      expect(mark).not.toHaveAttribute('role');
      expect(component.getByTestId('BrandLogo')).toHaveTextContent(
        `${BRAND_LOGO.first}${BRAND_LOGO.second}`,
      );
    });
  });

  describe('mark only', () => {
    test('exposes the mark as a labelled image', () => {
      const component = renderLogo({ withWordmark: false });

      expect(
        component.getByRole('img', { name: BRAND_LOGO.label }),
      ).toBeInTheDocument();
    });
  });

  test('draws every path of the gauge mark', () => {
    const component = renderLogo({ withWordmark: false });

    expect(
      component.getByTestId('BrandLogoMark').querySelectorAll('path'),
    ).toHaveLength(BRAND_MARK_PATHS.length);
  });

  test('passes the caller className through', () => {
    const component = renderLogo({ className: 'text-xl', withWordmark: true });

    expect(component.getByTestId('BrandLogo')).toHaveClass('text-xl');
  });
});
