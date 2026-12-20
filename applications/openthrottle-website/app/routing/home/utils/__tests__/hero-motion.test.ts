import { describe, expect, test } from 'vitest';

import {
  HERO_HEADLINE,
  HERO_MOTION,
  HERO_RESTING_FRAME,
} from '~/routing/home/config/hero-motion';
import { HERO_LAP } from '~/routing/home/data/hero-lap';
import { HERO_TRACK_APEXES } from '~/routing/home/data/hero-track';

import {
  buildHeadlineKeyframes,
  buildHeroStyles,
  buildKeyframes,
  getHeadlineAnimation,
  getHeadlineTiming,
  getLapAnimation,
  getLapCounterAnimation,
  getStopPercent,
} from '../hero-motion';

describe('getStopPercent', () => {
  test('spreads stops evenly from 0% to 100%', () => {
    expect(getStopPercent(0, 121)).toBe('0.00%');
    expect(getStopPercent(1, 121)).toBe('0.83%');
    expect(getStopPercent(120, 121)).toBe('100.00%');
  });
});

describe('buildKeyframes', () => {
  test('writes one stop per frame', () => {
    expect(buildKeyframes('x', ['a:1', 'a:2'])).toBe(
      '@keyframes x{0.00%{a:1}100.00%{a:2}}',
    );
  });
});

describe('animation shorthands', () => {
  test('loop on the lap period after the shared delay', () => {
    expect(getLapAnimation('apex-car')).toBe(
      `apex-car ${HERO_LAP.durationSeconds}s linear ${HERO_LAP.delaySeconds}s infinite both`,
    );
  });

  test('step the LOOP counter at each apex, the first one reached first', () => {
    const { delaySeconds, durationSeconds, maxCount } = HERO_LAP;
    const { lap } = HERO_RESTING_FRAME;
    const stepSeconds = durationSeconds / HERO_TRACK_APEXES.length;
    const firstApex = HERO_TRACK_APEXES[0]?.at ?? 0;
    const delay = delaySeconds + (durationSeconds * firstApex) / 100;

    expect(getLapCounterAnimation()).toBe(
      `${HERO_MOTION.lap} ${(stepSeconds * (maxCount - lap)).toFixed(3)}s steps(${maxCount - lap},start) ${delay.toFixed(3)}s infinite`,
    );
  });

  test('relies on the apexes being evenly spaced round the lap', () => {
    const spacing = 100 / HERO_TRACK_APEXES.length;

    HERO_TRACK_APEXES.forEach((apex, index) => {
      const first = HERO_TRACK_APEXES[0]?.at ?? 0;

      expect(apex.at - first).toBeCloseTo(spacing * index, 1);
    });
  });
});

describe('buildHeroStyles', () => {
  const styles = buildHeroStyles(3);

  test('emits a full lap of stops for every sampled channel', () => {
    [
      HERO_MOTION.car,
      HERO_MOTION.glow,
      HERO_MOTION.speed,
      HERO_MOTION.sweep,
      HERO_MOTION.trailBright,
      HERO_MOTION.trailSoft,
    ].forEach((name) => {
      const rule = new RegExp(`@keyframes ${name}\\{([^\\n]*)\\}`).exec(styles);
      const stops = rule?.[1]?.match(/%\{/g) ?? [];

      expect(stops).toHaveLength(HERO_LAP.stops);
    });
  });

  test('declares the resting frame as typed property defaults', () => {
    expect(styles).toContain(`@property ${HERO_MOTION.sweepProperty}`);
    expect(styles).toContain(`@property ${HERO_MOTION.speedProperty}`);
  });

  test('stops all hero motion when the user prefers reduced motion', () => {
    expect(styles).toContain(
      '@media (prefers-reduced-motion: reduce){[data-apex-motion]{animation:none!important}}',
    );
  });
});

describe('headline rotation', () => {
  test('holds each headline for one lap', () => {
    expect(getHeadlineTiming().hold).toBeCloseTo(HERO_LAP.durationSeconds);
  });

  test('hands over just after the second apex', () => {
    const { firstSwap, hold } = getHeadlineTiming();
    const firstApex = HERO_TRACK_APEXES[0]?.at ?? 0;
    const apexSeconds = HERO_LAP.durationSeconds / HERO_TRACK_APEXES.length;
    const secondApex =
      HERO_LAP.delaySeconds +
      (HERO_LAP.durationSeconds * firstApex) / 100 +
      apexSeconds;

    expect(firstSwap).toBeCloseTo(secondApex + HERO_HEADLINE.exitSeconds);
    expect(firstSwap).toBeLessThanOrEqual(hold);
  });

  test('shows the lead at first paint and holds the rest for their turn', () => {
    expect(getHeadlineAnimation(0, 3)).toBe(
      'apex-headline 20.400s linear -1.084s infinite both',
    );
    expect(getHeadlineAnimation(1, 3)).toBe(
      'apex-headline 20.400s linear 5.716s infinite both',
    );
    expect(getHeadlineAnimation(2, 3)).toBe(
      'apex-headline 20.400s linear 12.516s infinite both',
    );
  });

  test('the lead is past its fade-in at first paint', () => {
    const { firstSwap, hold } = getHeadlineTiming();

    expect(hold - firstSwap).toBeGreaterThanOrEqual(HERO_HEADLINE.fadeSeconds);
  });

  test('fades the outgoing headline out before the next fades in', () => {
    expect(buildHeadlineKeyframes(3)).toBe(
      '@keyframes apex-headline{0%,1.47%{opacity:0}2.94%,33.33%{opacity:1}34.80%,100%{opacity:0}}',
    );
  });
});
