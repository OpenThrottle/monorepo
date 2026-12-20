import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { ApexSection } from '../ApexSection';

describe('ApexSection Component', () => {
  test('renders a section with the anchor id and its children', () => {
    const component = render(
      <ApexSection id="install">
        <p data-testid="child" />
      </ApexSection>,
    );
    const section = component.getByTestId('ApexSection');

    expect(section.tagName).toBe('SECTION');
    expect(section).toHaveAttribute('id', 'install');
    expect(component.getByTestId('child')).toBeInTheDocument();
  });

  test('applies the band and column classes to their own elements', () => {
    const component = render(
      <ApexSection className="py-24" innerClassName="flex">
        <p data-testid="child" />
      </ApexSection>,
    );
    const section = component.getByTestId('ApexSection');

    expect(section).toHaveClass('py-24');
    expect(component.getByTestId('child').parentElement).toHaveClass('flex');
  });
});
