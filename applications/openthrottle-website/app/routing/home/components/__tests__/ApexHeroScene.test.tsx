import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_HERO } from '~/routing/home/data/copy';

import { ApexHeroScene } from '../ApexHeroScene';

describe('ApexHeroScene Component', () => {
  test('exposes the dial and circuit as one described image', () => {
    const component = render(<ApexHeroScene />);
    const scene = component.getByRole('img', { name: APEX_HERO.sceneLabel });

    expect(scene).toContainElement(component.getByTestId('ApexDial'));
    expect(scene).toContainElement(component.getByTestId('ApexTrack'));
  });
});
