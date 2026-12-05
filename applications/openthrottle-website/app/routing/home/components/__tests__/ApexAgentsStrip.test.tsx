import { render, within } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_AGENTS } from '~/routing/home/data/copy';

import { ApexAgentsStrip } from '../ApexAgentsStrip';

describe('ApexAgentsStrip Component', () => {
  test('lists every supported agent CLI as a text chip', () => {
    const component = render(<ApexAgentsStrip />);
    const list = component.getByRole('list', { name: APEX_AGENTS.ariaLabel });

    expect(within(list).getAllByRole('listitem')).toHaveLength(
      APEX_AGENTS.commands.length,
    );
    expect(list.querySelector('img, svg')).toBeNull();
  });
});
