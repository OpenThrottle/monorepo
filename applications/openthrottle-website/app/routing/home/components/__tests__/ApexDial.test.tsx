import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { HERO_DIAL } from '~/routing/home/config/hero-motion';

import { ApexDial } from '../ApexDial';

describe('ApexDial Component', () => {
  test('renders one positioned label per scale mark, in order', () => {
    const component = render(<ApexDial />);
    const labels = component.getAllByTestId('ApexDialLabel');

    expect(labels).toHaveLength(HERO_DIAL.labels.length);
    expect(labels.map((label) => Number(label.textContent))).toEqual([
      ...HERO_DIAL.labels,
    ]);
    labels.forEach((label) => {
      expect(label.style.left).toMatch(/%$/);
      expect(label.style.top).toMatch(/%$/);
    });
  });

  test('draws the readout from the animated speed property', () => {
    const component = render(<ApexDial />);

    expect(component.getByTestId('ApexDialSpeed')).toHaveAttribute(
      'data-apex-speed',
    );
  });

  test('passes the caller className through', () => {
    const component = render(<ApexDial className="w-[250px]" />);

    expect(component.getByTestId('ApexDial')).toHaveClass('w-[250px]');
  });
});
