import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import * as React from 'react';
import { beforeEach, describe, expect, test } from 'vitest';

import type { PlanRunDialogSectionProps } from '../PlanRunDialogSection';
import { PlanRunDialogSection } from '../PlanRunDialogSection';

describe('PlanRunDialogSection Component', () => {
  let props: PlanRunDialogSectionProps;

  const renderSection = (): RenderResult => {
    return render(<PlanRunDialogSection {...props} />);
  };

  beforeEach(() => {
    props = {
      children: <span data-testid="child" />,
      heading: 'Heading',
      notice: 'Notice',
      testId: 'section',
    };
  });

  test('is a region named by its heading, holding the notice and children', () => {
    const component = renderSection();
    const region = component.getByRole('region', { name: props.heading });

    expect(region).toContainElement(component.getByTestId('section-notice'));
    expect(region).toContainElement(component.getByTestId('child'));
    expect(component.queryByRole('button')).not.toBeInTheDocument();
  });

  describe('with an action', () => {
    test('renders it inside the section', () => {
      props = { ...props, action: <button type="button">Act</button> };
      const component = renderSection();

      expect(component.getByTestId('section')).toContainElement(
        component.getByRole('button'),
      );
    });
  });
});
