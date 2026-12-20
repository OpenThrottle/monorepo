import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_PRODUCT } from '~/routing/home/data/copy';

import { ApexProduct } from '../ApexProduct';

describe('ApexProduct Component', () => {
  test('is the #product anchor with one row per feature, alternating', () => {
    const component = render(<ApexProduct />);
    const rows = component.getAllByTestId('ApexProductRow');

    expect(component.getByTestId('ApexSection')).toHaveAttribute(
      'id',
      'product',
    );
    expect(rows).toHaveLength(APEX_PRODUCT.rows.length);
    expect(rows[1]).toHaveClass('md:flex-row-reverse');
    expect(component.getByTestId('ApexVignettes')).toBeInTheDocument();
  });
});
