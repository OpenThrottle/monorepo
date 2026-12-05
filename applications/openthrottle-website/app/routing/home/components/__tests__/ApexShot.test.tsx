import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { PRODUCT_SHOTS } from '~/routing/home/data/product-shots';

import { ApexShot } from '../ApexShot';

describe('ApexShot Component', () => {
  test('renders the shot lazily with its intrinsic size and alt text', () => {
    const component = render(<ApexShot alt="A plan" shot="plans" />);
    const image = component.getByRole('img', { name: 'A plan' });

    expect(image).toHaveAttribute('src', PRODUCT_SHOTS.plans.src);
    expect(image).toHaveAttribute('width', String(PRODUCT_SHOTS.plans.width));
    expect(image).toHaveAttribute('height', String(PRODUCT_SHOTS.plans.height));
    expect(image).toHaveAttribute('loading', 'lazy');
  });

  describe('with a crop', () => {
    test('positions the image inside its frame', () => {
      const component = render(<ApexShot alt="A plan" shot="plans" />);

      expect(component.getByRole('img').style.left).toBe(
        PRODUCT_SHOTS.plans.crop.left,
      );
    });
  });

  describe('without a crop', () => {
    test('fills the frame', () => {
      const component = render(<ApexShot alt="App" shot="appWindow" />);

      expect(component.getByRole('img').style.width).toBe('100%');
    });
  });
});
