import {
  HERO_HEADLINE,
  HERO_MOTION,
  HERO_RESTING_FRAME,
  RISE_EASING,
} from '~/routing/home/config/hero-motion';
import { HERO_LAP, HERO_LAP_SAMPLES } from '~/routing/home/data/hero-lap';
import { HERO_TRACK_APEXES } from '~/routing/home/data/hero-track';

/**
 * @description Builders for the hero's CSS motion. The lap is pure CSS (no
 * rAF), so the server renders the final geometry and nothing shifts on
 * hydration; every animated element carries `data-apex-motion`, which the
 * reduced-motion rule stops on its resting frame.
 */

/** @description The keyframe offset of stop `index` of `stops`, e.g. `0.83%`. */
export const getStopPercent = (index: number, stops: number): string => {
  return `${((index * 100) / (stops - 1)).toFixed(2)}%`;
};

/** @description One `@keyframes` rule from per-stop declaration blocks. */
export const buildKeyframes = (
  name: string,
  frames: readonly string[],
): string => {
  const body = frames
    .map((frame, index) => `${getStopPercent(index, frames.length)}{${frame}}`)
    .join('');

  return `@keyframes ${name}{${body}}`;
};

/** @description The `animation` shorthand for a channel of the looping lap. */
export const getLapAnimation = (name: string): string => {
  const { delaySeconds, durationSeconds } = HERO_LAP;

  return `${name} ${durationSeconds}s linear ${delaySeconds}s infinite both`;
};

/**
 * @description The LOOP counter: one count each time the rider passes an
 * apex. It rests on the resting frame's lap, steps as the first apex is
 * reached, then once per apex (they are evenly spaced round the lap) until
 * it wraps at `maxCount`.
 * No fill mode, so the resting value shows until the first apex.
 */
export const getLapCounterAnimation = (): string => {
  const { delaySeconds, durationSeconds, maxCount } = HERO_LAP;
  const firstApex = HERO_TRACK_APEXES[0]?.at ?? 0;
  const stepSeconds = durationSeconds / HERO_TRACK_APEXES.length;
  const steps = maxCount - HERO_RESTING_FRAME.lap;
  const total = (stepSeconds * steps).toFixed(3);
  const delay = (delaySeconds + (durationSeconds * firstApex) / 100).toFixed(3);

  return `${HERO_MOTION.lap} ${total}s steps(${steps},start) ${delay}s infinite`;
};

/**
 * @description When the headline rotation hands over, in seconds of the lap
 * clock: `hold` is how long each headline shows and `firstSwap` the moment
 * the first one gives way, just past the apex that ends its hold.
 */
export const getHeadlineTiming = (): {
  readonly firstSwap: number;
  readonly hold: number;
} => {
  const { apexesShown, exitSeconds } = HERO_HEADLINE;
  const { delaySeconds, durationSeconds } = HERO_LAP;
  const firstApex = HERO_TRACK_APEXES[0]?.at ?? 0;
  const apexSeconds = durationSeconds / HERO_TRACK_APEXES.length;
  const firstApexSeconds = delaySeconds + (durationSeconds * firstApex) / 100;

  return {
    firstSwap: firstApexSeconds + apexSeconds * (apexesShown - 1) + exitSeconds,
    hold: apexSeconds * apexesShown,
  };
};

/**
 * @description The `animation` for headline `index` of `count`. Every one
 * runs the same keyframes over the whole rotation, offset by its turn; the
 * first starts part-way into its hold (a negative delay), so it is already
 * showing at first paint, and the rest wait hidden for their turn.
 */
export const getHeadlineAnimation = (index: number, count: number): string => {
  const { firstSwap, hold } = getHeadlineTiming();
  const cycle = (hold * count).toFixed(3);
  const delay = (firstSwap + (index - 1) * hold).toFixed(3);

  return `${HERO_MOTION.headline} ${cycle}s linear ${delay}s infinite both`;
};

/**
 * @description The headline keyframes for a rotation of `count`. A handover
 * takes `fadeSeconds`: the outgoing headline fades out over the first half
 * and the incoming one fades in over the second, so the two never overlap.
 */
export const buildHeadlineKeyframes = (count: number): string => {
  const { fadeSeconds } = HERO_HEADLINE;
  const { hold } = getHeadlineTiming();
  const percent = (seconds: number): string => {
    return `${((seconds * 100) / (hold * count)).toFixed(2)}%`;
  };

  const half = fadeSeconds / 2;

  return `@keyframes ${HERO_MOTION.headline}{0%,${percent(half)}{opacity:0}${percent(fadeSeconds)},${percent(hold)}{opacity:1}${percent(hold + half)},100%{opacity:0}}`;
};

/** @description The copy column's staggered rise-in, `delay` seconds late. */
export const getRiseAnimation = (delaySeconds: number): string => {
  return `${HERO_MOTION.rise} 0.9s ${RISE_EASING} ${delaySeconds}s both`;
};

const buildTrailFrames = (
  pairs: readonly (readonly [number, number])[],
  opacities: readonly number[],
): string[] => {
  return pairs.map(([dash, offset], index) => {
    const gap = HERO_LAP.trackLength - dash;

    return `stroke-dasharray:${dash} ${gap};stroke-dashoffset:${offset};opacity:${opacities[index] ?? 1}`;
  });
};

const buildRingKeyframes = (name: string, at: number): string => {
  const hidden = 'transform:scale(.5);opacity:0';
  const spent = 'transform:scale(4);opacity:0';

  return `@keyframes ${name}{0%,${(at - 0.4).toFixed(2)}%{${hidden}}${at}%{transform:scale(.6);opacity:1}${(at + 11).toFixed(2)}%{${spent}}100%{${spent}}}`;
};

/**
 * @description Every rule the hero's motion needs, as one stylesheet: the
 * typed custom properties (whose initial values are the resting frame), the
 * lap's keyframes, the headline rotation over `headlineCount` headlines, the
 * counters, the entrance and the reduced-motion stop.
 */
export const buildHeroStyles = (headlineCount: number): string => {
  const { car, glow, glowOpacity, speed, sweep, trail, trailBright } =
    HERO_LAP_SAMPLES;
  const softOpacity = trailBright.map((bright) => 1 - bright);
  const { lap, speed: restSpeed, sweepDegrees } = HERO_RESTING_FRAME;

  return [
    `@property ${HERO_MOTION.speedProperty}{syntax:'<integer>';inherits:true;initial-value:${restSpeed}}`,
    `@property ${HERO_MOTION.sweepProperty}{syntax:'<angle>';inherits:true;initial-value:${sweepDegrees}deg}`,
    `@property ${HERO_MOTION.lapProperty}{syntax:'<integer>';inherits:true;initial-value:${lap}}`,
    buildKeyframes(
      HERO_MOTION.car,
      car.map((value) => `offset-distance:${value}%`),
    ),
    buildKeyframes(
      HERO_MOTION.speed,
      speed.map((value) => `${HERO_MOTION.speedProperty}:${value}`),
    ),
    buildKeyframes(
      HERO_MOTION.sweep,
      sweep.map((value) => `${HERO_MOTION.sweepProperty}:${value}deg`),
    ),
    buildKeyframes(
      HERO_MOTION.trailBright,
      buildTrailFrames(trail, trailBright),
    ),
    buildKeyframes(HERO_MOTION.trailSoft, buildTrailFrames(trail, softOpacity)),
    buildKeyframes(HERO_MOTION.glow, buildTrailFrames(glow, glowOpacity)),
    ...HERO_TRACK_APEXES.map((apex, index) => {
      return buildRingKeyframes(`${HERO_MOTION.ringPrefix}${index}`, apex.at);
    }),
    `@keyframes ${HERO_MOTION.lap}{from{${HERO_MOTION.lapProperty}:${lap}}to{${HERO_MOTION.lapProperty}:${HERO_LAP.maxCount}}}`,
    buildHeadlineKeyframes(headlineCount),
    `@keyframes ${HERO_MOTION.rise}{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}`,
    `@keyframes ${HERO_MOTION.fade}{from{opacity:0}to{opacity:1}}`,
    `@keyframes ${HERO_MOTION.pulse}{0%{box-shadow:0 0 0 0 color-mix(in srgb, var(--apex-blue) 55%, transparent)}100%{box-shadow:0 0 0 12px transparent}}`,
    // WebKit interpolates an <integer> property through fractions, which a
    // counter rejects (it shows 0); calc() rounds it in the counter's slot.
    `[data-apex-speed]::after{counter-reset:apex-speed calc(var(${HERO_MOTION.speedProperty}));content:counter(apex-speed)}`,
    `[data-apex-lap]::after{counter-reset:apex-lap calc(var(${HERO_MOTION.lapProperty}));content:counter(apex-lap)}`,
    `@media (prefers-reduced-motion: reduce){[data-apex-motion]{animation:none!important}}`,
  ].join('\n');
};
