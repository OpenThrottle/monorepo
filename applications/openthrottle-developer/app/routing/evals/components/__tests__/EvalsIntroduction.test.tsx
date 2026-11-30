import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { EvalsIntroduction } from '~/routing/evals/components/EvalsIntroduction';
import { EVAL_TRAJECTORIES_COPY } from '~/routing/evals/data/copy';
import { renderEvals } from '~/routing/evals/testing/renderEvals';

describe('EvalsIntroduction', () => {
  test('renders the page heading with the How it works trigger', () => {
    const component = renderEvals(
      <EvalsIntroduction
        description={EVAL_TRAJECTORIES_COPY.pageDescription}
      />,
    );

    expect(component.getByTestId('EvalsIntroduction')).toBeInTheDocument();
    expect(component.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(
      component.getByTestId('GlobalFeatureOnboardingTrigger'),
    ).toBeInTheDocument();
    expect(
      component.getByText(EVAL_TRAJECTORIES_COPY.pageDescription),
    ).toBeInTheDocument();
  });
});
