import { render, within } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_BYO } from '~/routing/home/data/copy';

import { ApexBringYourOwn } from '../ApexBringYourOwn';

describe('ApexBringYourOwn Component', () => {
  test('renders the section heading and its numbered points', () => {
    const component = render(<ApexBringYourOwn />);
    const section = component.getByTestId('ApexSection');

    expect(
      component.getByRole('heading', { level: 2, name: APEX_BYO.heading }),
    ).toBeInTheDocument();
    expect(
      within(section.querySelector('ol') ?? section).getAllByRole('listitem'),
    ).toHaveLength(APEX_BYO.points.length);
  });

  test('carries the agents card', () => {
    const component = render(<ApexBringYourOwn />);

    expect(component.getByTestId('ApexAgentPlans')).toBeInTheDocument();
  });
});
