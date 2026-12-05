/**
 * Tunables for the hero's speedometer and lap: the dial's scale, the names
 * its CSS motion is emitted under, and the frame it rests on when motion is
 * reduced (also the frame the share card draws).
 */

/**
 * @description The speedometer's scale: labels every 40 MPH round a 270°
 * arc that starts bottom-left (225°, clockwise from 12 o'clock). Labels sit
 * on a circle `labelRadius` percent of the dial from its centre.
 */
export const HERO_DIAL = {
  arcDegrees: 270,
  labelRadius: 33.5,
  labels: [0, 40, 80, 120, 160, 200, 240],
  startDegrees: 225,
} as const;

/**
 * @description The CSS animation names the hero's keyframes are emitted
 * under, and the custom properties the lap drives.
 */
export const HERO_MOTION = {
  car: 'apex-car',
  fade: 'apex-fade',
  glow: 'apex-trail-glow',
  headline: 'apex-headline',
  lap: 'apex-lap',
  lapProperty: '--apex-lap',
  pulse: 'apex-pulse',
  ringPrefix: 'apex-ring-',
  rise: 'apex-rise',
  speed: 'apex-speed',
  speedProperty: '--apex-speed',
  sweep: 'apex-sweep',
  sweepProperty: '--apex-sweep',
  trailBright: 'apex-trail-bright',
  trailSoft: 'apex-trail-soft',
} as const;

export type HeroMotionKey = keyof typeof HERO_MOTION;
export type HeroMotionValue = (typeof HERO_MOTION)[HeroMotionKey];

/**
 * @description The frame the hero rests on: the `@property` initial values,
 * shown before the lap starts and whenever motion is reduced.
 */
export const HERO_RESTING_FRAME = {
  lap: 44,
  speed: 210,
  sweepDegrees: 236.2,
} as const;

export type HeroRestingFrameKey = keyof typeof HERO_RESTING_FRAME;
export type HeroRestingFrameValue =
  (typeof HERO_RESTING_FRAME)[HeroRestingFrameKey];

/** @description The easing of the hero copy's entrance. */
export const RISE_EASING = 'cubic-bezier(.2,.7,.2,1)';

/**
 * @description How many of the circuit's vertices the animated trails skip
 * between the ones they keep. WebKit scatters or drops a dash drawn on the
 * full 800-vertex circuit; at a sixth of them it draws the one dash Chromium
 * does, and the chords stay well under a pixel off the curve.
 */
export const HERO_TRAIL_STRIDE = 6;

/**
 * @description The hero headline's rotation, timed off the lap: each headline
 * holds for `apexesShown` apexes (one lap) and hands over `exitSeconds` after
 * the rider passes the last of them, as the throttle opens. A handover takes
 * `fadeSeconds`: out, then in.
 */
export const HERO_HEADLINE = {
  apexesShown: 2,
  exitSeconds: 0.3,
  fadeSeconds: 0.6,
} as const;

export type HeroHeadlineKey = keyof typeof HERO_HEADLINE;
export type HeroHeadlineValue = (typeof HERO_HEADLINE)[HeroHeadlineKey];
