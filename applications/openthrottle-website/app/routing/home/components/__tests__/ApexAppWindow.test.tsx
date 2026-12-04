import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_APP_WINDOW } from '~/routing/home/data/copy';
import { PRODUCT_SHOTS } from '~/routing/home/data/product-shots';

import { ApexAppWindow } from '../ApexAppWindow';

describe('ApexAppWindow Component', () => {
  test('loads the first screenshot eagerly at its intrinsic size', () => {
    const component = render(<ApexAppWindow />);
    const image = component.getByRole('img', { name: APEX_APP_WINDOW.alt });

    expect(image).toHaveAttribute('src', PRODUCT_SHOTS.appWindow.src);
    expect(image).toHaveAttribute(
      'width',
      String(PRODUCT_SHOTS.appWindow.width),
    );
    expect(image).not.toHaveAttribute('loading', 'lazy');
  });

  test('stops its motion when reduced motion is on', () => {
    const component = render(<ApexAppWindow />);
    const animated = component
      .getByTestId('ApexAppWindow')
      .querySelectorAll('[class*="animate-apex"]');

    expect(animated.length).toBeGreaterThan(0);
    animated.forEach((element) => {
      expect(element.getAttribute('class')).toContain(
        'motion-reduce:animate-none',
      );
    });
  });
});
