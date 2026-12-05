import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_SETUP } from '~/routing/home/data/copy';

import { ApexInstaller } from '../ApexInstaller';

describe('ApexInstaller Component', () => {
  test('is one described image', () => {
    const component = render(<ApexInstaller />);

    expect(
      component.getByRole('img', { name: APEX_SETUP.installer.ariaLabel }),
    ).toBeInTheDocument();
  });

  test('stops its motion when reduced motion is on', () => {
    const component = render(<ApexInstaller />);
    const animated = component
      .getByTestId('ApexInstaller')
      .querySelectorAll('[class*="animate-apex"]');

    expect(animated.length).toBeGreaterThan(0);
    animated.forEach((element) => {
      expect(element.getAttribute('class')).toContain(
        'motion-reduce:animate-none',
      );
    });
  });
});
