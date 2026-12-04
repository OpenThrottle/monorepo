import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { ApexKicker } from '../ApexKicker';

describe('ApexKicker Component', () => {
  test('renders its children in a paragraph with the caller className', () => {
    const component = render(
      <ApexKicker className="mb-2">
        <span data-testid="child" />
      </ApexKicker>,
    );
    const kicker = component.getByTestId('ApexKicker');

    expect(kicker.tagName).toBe('P');
    expect(kicker).toHaveClass('font-label', 'mb-2');
    expect(component.getByTestId('child')).toBeInTheDocument();
  });
});
