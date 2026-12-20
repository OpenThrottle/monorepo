import { render, within } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_PRODUCT } from '~/routing/home/data/copy';

import { ApexProductRow } from '../ApexProductRow';

const [row] = APEX_PRODUCT.rows;

describe('ApexProductRow Component', () => {
  test('renders an h3, the screenshot and the numbered points', () => {
    const component = render(<ApexProductRow reversed={false} row={row} />);

    expect(
      component.getByRole('heading', { level: 3, name: row.heading }),
    ).toBeInTheDocument();
    expect(component.getByRole('img', { name: row.alt })).toBeInTheDocument();
    expect(
      within(component.getByRole('list')).getAllByRole('listitem'),
    ).toHaveLength(row.points.length);
  });

  describe('when reversed', () => {
    test('flips the sides from md up', () => {
      const component = render(<ApexProductRow reversed={true} row={row} />);

      expect(component.getByTestId('ApexProductRow')).toHaveClass(
        'md:flex-row-reverse',
      );
    });
  });

  describe('when not reversed', () => {
    test('keeps the screenshot first', () => {
      const component = render(<ApexProductRow reversed={false} row={row} />);

      expect(component.getByTestId('ApexProductRow')).toHaveClass(
        'md:flex-row',
      );
    });
  });
});
