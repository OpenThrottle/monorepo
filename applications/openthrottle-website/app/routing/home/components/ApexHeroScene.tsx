import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { HERO_MOTION } from '~/routing/home/config/hero-motion';
import { APEX_HERO } from '~/routing/home/data/copy';

import { ApexDial } from './ApexDial';
import { ApexTrack } from './ApexTrack';

export interface ApexHeroSceneProps {
  readonly className?: string;
}

/**
 * @description The dial over the circuit, described as one image. On a phone
 * and a tablet it sits in the copy's flow, centred; from `lg` it leaves the
 * flow and fills the hero behind the copy, with the dial top right.
 */
export const ApexHeroScene = (
  props: ApexHeroSceneProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const fade = `${HERO_MOTION.fade} 1.2s ease-out both`;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      aria-label={APEX_HERO.sceneLabel}
      className={cn(
        'relative z-[-1] -mx-5 h-[440px] self-stretch overflow-hidden md:-mx-8 md:h-[560px]',
        'lg:absolute lg:top-0 lg:left-1/2 lg:mr-0 lg:-ml-[720px] lg:h-[860px] lg:w-[1440px] lg:overflow-visible',
        className,
      )}
      data-apex-motion={true}
      data-testid="ApexHeroScene"
      role="img"
      style={{ animation: fade }}
    >
      <div className="absolute top-[136px] left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center md:top-[176px] lg:top-[290px] lg:left-[1140px]">
        <ApexDial className="w-[250px] md:w-[310px] lg:w-[350px]" />
      </div>
      <ApexTrack />
    </div>
  );
};
