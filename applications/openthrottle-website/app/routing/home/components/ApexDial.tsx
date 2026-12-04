import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { HERO_DIAL, HERO_MOTION } from '~/routing/home/config/hero-motion';
import { APEX_DIAL } from '~/routing/home/data/copy';
import { HERO_DIAL_LAYERS } from '~/routing/home/data/hero-dial';
import { getDialLabelPosition } from '~/routing/home/utils/dial';
import {
  getLapAnimation,
  getLapCounterAnimation,
} from '~/routing/home/utils/hero-motion';

export interface ApexDialProps {
  readonly className?: string;
}

/**
 * @description The MPH speedometer. Its needle, lit arc and readout follow
 * `--apex-sweep` / `--apex-speed`, which the lap keyframes drive; with motion
 * reduced they rest on the properties' initial values. Purely decorative:
 * the hero scene around it carries the description.
 */
export const ApexDial = (props: ApexDialProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { labels } = HERO_DIAL;
  const { loop, unit } = APEX_DIAL;

  // Handlers

  // Markup
  const layers = HERO_DIAL_LAYERS.map((layer) => (
    <div
      className="absolute rounded-full"
      key={String(layer.background)}
      style={layer}
    />
  ));

  const scale = labels.map((label, index) => {
    const position = getDialLabelPosition(index, labels.length);

    return (
      <span
        className="font-label text-apex-paper/60 absolute -translate-x-1/2 -translate-y-1/2 text-[10.5px] md:text-[12.6px]"
        data-testid="ApexDialLabel"
        key={label}
        style={position}
      >
        {label}
      </span>
    );
  });

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      className={cn('relative aspect-square rounded-full', className)}
      data-apex-motion={true}
      data-testid="ApexDial"
      style={{ animation: getLapAnimation(HERO_MOTION.sweep) }}
    >
      {layers}
      <div
        className="absolute inset-[9%]"
        style={{
          transform: `rotate(calc(225deg + var(${HERO_MOTION.sweepProperty})))`,
        }}
      >
        <span className="absolute top-0 left-1/2 -mt-[3px] -ml-[7px] size-3.5 rounded-full bg-white shadow-[0_0_0_4px_color-mix(in_srgb,var(--apex-blue)_35%,transparent),0_0_26px_7px_color-mix(in_srgb,var(--apex-blue)_90%,transparent)]" />
      </div>
      {scale}
      <span className="font-label text-apex-blue-light absolute top-[86%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-[11.5px] tracking-[0.2em] md:text-[14px]">
        {unit}
      </span>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-[25px] text-center">
        <span
          className="apex-display text-[50px] leading-[0.9] tracking-[-0.04em] tabular-nums md:text-[62px] lg:text-[70px]"
          data-apex-motion={true}
          data-apex-speed={true}
          data-testid="ApexDialSpeed"
          style={{ animation: getLapAnimation(HERO_MOTION.speed) }}
        />
        <div className="font-label text-apex-paper/60 mt-3 text-[11.9px] tracking-[0.16em]">
          {loop}{' '}
          <span
            className="text-apex-paper"
            data-apex-lap={true}
            data-apex-motion={true}
            style={{ animation: getLapCounterAnimation() }}
          />
        </div>
      </div>
    </div>
  );
};
