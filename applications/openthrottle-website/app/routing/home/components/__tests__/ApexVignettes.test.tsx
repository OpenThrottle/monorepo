import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_VIGNETTES } from '~/routing/home/data/copy';

import { ApexVignettes } from '../ApexVignettes';

describe('ApexVignettes Component', () => {
  test('renders three cards, each with an h3', () => {
    const component = render(<ApexVignettes />);

    expect(component.getAllByRole('article')).toHaveLength(3);
    expect(
      component.getAllByRole('heading', { level: 3 }).map((h) => h.textContent),
    ).toEqual([
      APEX_VIGNETTES.approval.heading,
      APEX_VIGNETTES.phone.heading,
      APEX_VIGNETTES.commits.heading,
    ]);
  });

  test('keeps the drawn approval prompt out of the accessibility tree', () => {
    const component = render(<ApexVignettes />);

    expect(component.queryByRole('button')).not.toBeInTheDocument();
  });
});
