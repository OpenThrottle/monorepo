import { render } from '@testing-library/react';
import { CalendarClock } from 'lucide-react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { ApexKicker } from '../ApexKicker';

describe('ApexKicker Component', () => {
  test('renders its children in a paragraph with the caller className', () => {
    const component = render(
      <ApexKicker className="mb-2" icon={undefined}>
        <span data-testid="child" />
      </ApexKicker>,
    );
    const kicker = component.getByTestId('ApexKicker');

    expect(kicker.tagName).toBe('P');
    expect(kicker).toHaveClass('font-label', 'mb-2');
    expect(component.getByTestId('child')).toBeInTheDocument();
  });

  describe('with an icon', () => {
    test('draws it before the label, hidden from assistive tech', () => {
      const component = render(
        <ApexKicker className={undefined} icon={CalendarClock}>
          Scheduled
        </ApexKicker>,
      );
      const kicker = component.getByTestId('ApexKicker');
      const icon = kicker.querySelector('svg');

      expect(icon).toHaveAttribute('aria-hidden', 'true');
      expect(kicker.firstChild).toBe(icon);
      expect(kicker).toHaveTextContent('Scheduled');
    });
  });

  describe('without an icon', () => {
    test('draws the label alone', () => {
      const component = render(
        <ApexKicker className={undefined} icon={undefined}>
          Scheduled
        </ApexKicker>,
      );

      expect(
        component.getByTestId('ApexKicker').querySelector('svg'),
      ).not.toBeInTheDocument();
    });
  });
});
