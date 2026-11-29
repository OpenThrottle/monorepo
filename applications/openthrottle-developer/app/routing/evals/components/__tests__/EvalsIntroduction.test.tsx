import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { EvalsIntroduction } from '~/routing/evals/components/EvalsIntroduction';
import { renderEvals } from '~/routing/evals/testing/renderEvals';

describe('EvalsIntroduction', () => {
  test('renders the page heading with the How it works trigger', () => {
    const component = renderEvals(<EvalsIntroduction />);

    expect(component.getByTestId('EvalsIntroduction')).toBeInTheDocument();
    expect(component.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(
      component.getByTestId('GlobalFeatureOnboardingTrigger'),
    ).toBeInTheDocument();
  });
});
