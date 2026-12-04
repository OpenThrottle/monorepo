import { render, within } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_BYO } from '~/routing/home/data/copy';

import { ApexAgentPlans } from '../ApexAgentPlans';

describe('ApexAgentPlans Component', () => {
  test('lists each agent found on the Mac', () => {
    const component = render(<ApexAgentPlans />);
    const list = component.getByRole('list', { name: APEX_BYO.found.heading });

    expect(within(list).getAllByRole('listitem')).toHaveLength(
      APEX_BYO.found.agents.length,
    );
  });

  test('shows the per-thread picker as static text, not controls', () => {
    const component = render(<ApexAgentPlans />);

    expect(component.queryByRole('button')).not.toBeInTheDocument();
    expect(component.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
