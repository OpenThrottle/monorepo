import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_SETUP } from '~/routing/home/data/copy';

import { ApexSetup } from '../ApexSetup';

describe('ApexSetup Component', () => {
  test('is the #install anchor with a section heading', () => {
    const component = render(<ApexSetup />);

    expect(component.getByTestId('ApexSection')).toHaveAttribute(
      'id',
      'install',
    );
    expect(
      component.getByRole('heading', { level: 2, name: APEX_SETUP.heading }),
    ).toBeInTheDocument();
  });

  test('lists each part the install puts on the Mac', () => {
    const component = render(<ApexSetup />);
    const terms = component.getByTestId('ApexSection').querySelectorAll('dt');

    expect(Array.from(terms).map((term) => term.textContent)).toEqual(
      APEX_SETUP.parts.map((part) => part.name),
    );
  });
});
