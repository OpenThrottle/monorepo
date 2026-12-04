import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import {
  HERO_TRACK_APEXES,
  HERO_TRACK_PATH,
} from '~/routing/home/data/hero-track';

import { ApexTrack } from '../ApexTrack';

describe('ApexTrack Component', () => {
  test('defines the circuit once and reuses it for every stroke', () => {
    const component = render(<ApexTrack />);
    const svg = component.getByTestId('ApexTrack');
    const paths = svg.querySelectorAll('path');

    expect(paths).toHaveLength(1);
    expect(paths[0]).toHaveAttribute('d', HERO_TRACK_PATH);
    svg.querySelectorAll('use').forEach((use) => {
      expect(use).toHaveAttribute('href', `#${paths[0]?.id}`);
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
