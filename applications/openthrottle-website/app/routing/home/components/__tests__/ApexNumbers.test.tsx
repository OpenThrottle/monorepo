import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_NUMBERS } from '~/routing/home/data/copy';

import { ApexNumbers } from '../ApexNumbers';

describe('ApexNumbers Component', () => {
  test('pairs each number with its explanation', () => {
    const component = render(<ApexNumbers />);
    const terms = component.getByTestId('ApexNumbers').querySelectorAll('dt');
    const details = component.getByTestId('ApexNumbers').querySelectorAll('dd');

    expect(terms).toHaveLength(APEX_NUMBERS.length);
    expect(details).toHaveLength(APEX_NUMBERS.length);
    APEX_NUMBERS.forEach((item, index) => {
      expect(terms[index]).toHaveTextContent(item.value);
    });
  });
});
