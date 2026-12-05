import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { HERO_TRAIL_STRIDE } from '~/routing/home/config/hero-motion';
import { HERO_LAP } from '~/routing/home/data/hero-lap';
import {
  HERO_TRACK_APEXES,
  HERO_TRACK_PATH,
} from '~/routing/home/data/hero-track';
import { thinPolyline } from '~/routing/home/utils/thinPolyline';

import { ApexTrack } from '../ApexTrack';

describe('ApexTrack Component', () => {
  test('reuses the defined circuit for the still strokes', () => {
    const component = render(<ApexTrack />);
    const svg = component.getByTestId('ApexTrack');
    const definition = svg.querySelector('defs path');

    expect(definition).toHaveAttribute('d', HERO_TRACK_PATH);
    svg.querySelectorAll('use').forEach((use) => {
      expect(use).toHaveAttribute('href', `#${definition?.id}`);
      expect(use).not.toHaveAttribute('data-apex-motion');
    });
  });

  test("draws each animated trail as a path measured in the samples' units", () => {
    const component = render(<ApexTrack />);
    const svg = component.getByTestId('ApexTrack');
    const trails = svg.querySelectorAll('path[data-apex-motion]');

    expect(trails).toHaveLength(3);
    trails.forEach((trail) => {
      expect(trail).toHaveAttribute(
        'd',
        thinPolyline(HERO_TRACK_PATH, HERO_TRAIL_STRIDE),
      );
      expect(trail).toHaveAttribute('pathLength', String(HERO_LAP.trackLength));
    });
  });

  test('marks both apexes and sends the rider along the circuit', () => {
    const component = render(<ApexTrack />);
    const svg = component.getByTestId('ApexTrack');

    expect(svg.querySelectorAll('circle')).toHaveLength(
      HERO_TRACK_APEXES.length * 2,
    );
    expect(component.getByTestId('ApexTrackRider').style.offsetPath).toContain(
      'path(',
    );
  });

  test('is hidden from assistive tech', () => {
    const component = render(<ApexTrack />);

    expect(component.getByTestId('ApexTrack')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});
