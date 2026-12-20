import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { ApexHeading } from '../ApexHeading';

describe('ApexHeading Component', () => {
  describe('level h2', () => {
    test('renders a level-2 heading in the display face', () => {
      const component = render(<ApexHeading level="h2">Heading</ApexHeading>);
      const heading = component.getByRole('heading', { level: 2 });

      expect(heading).toHaveClass('apex-display');
    });
  });

  describe('level h3', () => {
    test('renders a level-3 heading', () => {
      const component = render(<ApexHeading level="h3">Heading</ApexHeading>);

      expect(component.getByRole('heading', { level: 3 })).toBeInTheDocument();
    });
  });

  test('passes the caller className through', () => {
    const component = render(
      <ApexHeading className="max-w-[15em]" level="h2">
        Heading
      </ApexHeading>,
    );

    expect(component.getByTestId('ApexHeading')).toHaveClass('max-w-[15em]');
  });
});
