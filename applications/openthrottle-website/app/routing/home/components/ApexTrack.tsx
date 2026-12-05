import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import {
  HERO_MOTION,
  HERO_TRAIL_STRIDE,
} from '~/routing/home/config/hero-motion';
import { HERO_LAP } from '~/routing/home/data/hero-lap';
import {
  HERO_TRACK_APEXES,
  HERO_TRACK_PATH,
} from '~/routing/home/data/hero-track';
import { getLapAnimation } from '~/routing/home/utils/hero-motion';
import { thinPolyline } from '~/routing/home/utils/thinPolyline';

export interface ApexTrackProps {
  readonly className?: string;
}

/**
 * @description The figure-of-eight circuit, tilted into perspective, with the
 * rider, its light trails and the apex rings. The still strokes reuse one
 * defined path. The three animated trails are their own paths, thinned to
 * {@link HERO_TRAIL_STRIDE} and measured with `pathLength` in the samples'
 * units, because WebKit scatters a dash along the full circuit. On a phone
 * the strokes, rings and rider are thickened so they survive the small scale.
 */
export const ApexTrack = (props: ApexTrackProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const pathId = 'apex-hero-track';
  const href = `#${pathId}`;
  const thinStroke = '[stroke-width:5] md:[stroke-width:2]';
  const trailStroke = '[stroke-width:12] md:[stroke-width:5]';
  const { trackLength } = HERO_LAP;
  const trailPath = thinPolyline(HERO_TRACK_PATH, HERO_TRAIL_STRIDE);

  // Handlers

  // Markup
  const apexes = HERO_TRACK_APEXES.map((apex, index) => {
    const origin = `${apex.x}px ${apex.y}px`;

    return (
      <g
        className="scale-[2.35] md:scale-100"
        key={apex.x}
        style={{ transformOrigin: origin }}
      >
        <circle
          cx={apex.x}
          cy={apex.y}
          data-apex-motion={true}
          r="12"
          stroke="var(--apex-blue-glow)"
          strokeWidth="2.5"
          style={{
            animation: getLapAnimation(`${HERO_MOTION.ringPrefix}${index}`),
            transformOrigin: origin,
          }}
        />
        <circle cx={apex.x} cy={apex.y} fill="var(--apex-paper)" r="5" />
      </g>
    );
  });

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <svg
      aria-hidden="true"
      className={cn(
        'absolute top-0 left-1/2 -ml-[760px] origin-[760px_650px] overflow-visible',
        '[transform:translateY(-290px)_scale(0.27)_perspective(1300px)_rotateX(60deg)_rotateZ(-14deg)_translateY(96px)]',
        'md:[transform:translateY(-290px)_scale(0.5)_perspective(1300px)_rotateX(60deg)_rotateZ(-14deg)_translateY(96px)]',
        'lg:left-0 lg:ml-0 lg:[transform:perspective(1300px)_rotateX(60deg)_rotateZ(-14deg)_translateY(96px)]',
        className,
      )}
      data-testid="ApexTrack"
      fill="none"
      height="860"
      viewBox="0 0 1440 860"
      width="1440"
    >
      <defs>
        <path d={HERO_TRACK_PATH} id={pathId} />
      </defs>
      <use
        className="[stroke-width:72] md:[stroke-width:30]"
        href={href}
        stroke="var(--apex-blue)"
        strokeLinejoin="round"
        strokeOpacity="0.07"
      />
      <use
        className={thinStroke}
        href={href}
        stroke="var(--apex-blue-light)"
        strokeLinejoin="round"
        strokeOpacity="0.4"
      />
      <path
        className="[stroke-width:28] blur-[6px] md:[stroke-width:12]"
        d={trailPath}
        data-apex-motion={true}
        pathLength={trackLength}
        stroke="var(--apex-blue)"
        strokeLinecap="round"
        strokeOpacity="0.35"
        style={{ animation: getLapAnimation(HERO_MOTION.glow) }}
      />
      <path
        className={cn(
          trailStroke,
          'drop-shadow-[0_0_6px_color-mix(in_srgb,var(--apex-blue-glow)_90%,transparent)]',
        )}
        d={trailPath}
        data-apex-motion={true}
        pathLength={trackLength}
        stroke="var(--apex-blue-pale)"
        strokeLinecap="round"
        style={{ animation: getLapAnimation(HERO_MOTION.trailSoft) }}
      />
      <path
        className={cn(trailStroke, 'drop-shadow-[0_0_6px_var(--apex-blue)]')}
        d={trailPath}
        data-apex-motion={true}
        pathLength={trackLength}
        stroke="#ffffff"
        strokeLinecap="round"
        style={{ animation: getLapAnimation(HERO_MOTION.trailBright) }}
      />
      {apexes}
      <rect
        className="[height:24px] [width:64px] [rx:12px] [x:-32px] [y:-12px] md:[height:11px] md:[width:30px] md:[rx:5.5px] md:[x:-15px] md:[y:-5.5px]"
        data-apex-motion={true}
        data-testid="ApexTrackRider"
        fill="#ffffff"
        height="11"
        rx="5.5"
        style={{
          animation: getLapAnimation(HERO_MOTION.car),
          filter: `drop-shadow(0 0 7px var(--apex-blue)) drop-shadow(0 0 20px color-mix(in srgb, var(--apex-blue) 95%, transparent))`,
          offsetPath: `path('${HERO_TRACK_PATH}')`,
          offsetRotate: 'auto',
        }}
        width="30"
        x="-15"
        y="-5.5"
      />
    </svg>
  );
};
