import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { Link } from 'react-router';

import { HERO_MOTION } from '~/routing/home/config/hero-motion';
import { APEX_HERO } from '~/routing/home/data/copy';
import {
  buildHeroStyles,
  getRiseAnimation,
} from '~/routing/home/utils/hero-motion';

import { ApexHeroScene } from './ApexHeroScene';
import { ApexInstallCommand } from './ApexInstallCommand';
import { ApexNav } from './ApexNav';

export interface ApexHeroProps {
  readonly className?: string;
}

/**
 * @description The landing page's first screen: nav, headline, install
 * command and the speedometer scene. The scene's motion is CSS emitted here,
 * so the server paints the final layout and the copy rises in on its own.
 */
export const ApexHero = (props: ApexHeroProps): React.ReactElement => {
  const { className } = props;

  // Hooks
  const heroStyles = React.useMemo(() => buildHeroStyles(), []);

  // Setup
  const { download, headline, kicker, lede, requirements } = APEX_HERO;
  const rise = (delaySeconds: number): React.CSSProperties => {
    return { animation: getRiseAnimation(delaySeconds) };
  };

  // Handlers

  // Markup
  const dot = <span className="text-brand">.</span>;

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <section
      className={cn(
        'relative overflow-hidden px-5 pb-12 md:px-8 md:pb-16 lg:h-[860px] lg:pb-0',
        'bg-[radial-gradient(110%_70%_at_78%_12%,color-mix(in_srgb,var(--apex-blue)_30%,transparent),transparent_58%),linear-gradient(170deg,var(--apex-ink-chrome)_0%,var(--apex-ink)_52%,var(--apex-ink)_100%)]',
        className,
      )}
      data-testid="ApexHero"
      id="top"
    >
      <style>{heroStyles}</style>
      <div className="relative isolate mx-auto flex h-full max-w-[1200px] flex-col">
        <ApexNav />

        <div className="flex flex-col items-start gap-6 pt-6 lg:w-[640px] lg:gap-[26px] lg:pt-[30px]">
          <p
            className="font-label text-apex-paper/80 m-0 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] tracking-[0.04em] md:text-[13px]"
            data-apex-motion={true}
            style={rise(0)}
          >
            <span
              aria-hidden="true"
              className="bg-brand size-[7px] rounded-full"
              data-apex-motion={true}
              style={{ animation: `${HERO_MOTION.pulse} 2s ease-out infinite` }}
            />
            <span className="hidden md:inline">{kicker.brand}</span>
            <span className="apex-display text-apex-paper border-apex-blue/70 bg-apex-blue/12 rounded-md border pt-[5px] pr-2.5 pb-1 pl-3 text-[15px] tracking-[0.16em]">
              {kicker.badge}
            </span>
            <span className="text-apex-paper/50">{kicker.note}</span>
          </p>

          <h1
            className="apex-display m-0 text-[36px] leading-[1.02] [font-stretch:108%] md:text-[58px] md:[font-stretch:118%] lg:text-[66px] lg:leading-none"
            data-apex-motion={true}
            style={rise(0.08)}
          >
            {headline.first}
            {dot}
            <br />
            {headline.second}
            {dot}
          </h1>

          <p
            className="text-apex-paper/75 m-0 max-w-[30em] text-[16.5px] leading-[1.5] text-pretty md:text-[18px] lg:text-[19px]"
            data-apex-motion={true}
            style={rise(0.18)}
          >
            {lede}
          </p>

          <ApexHeroScene />

          <div
            className="flex flex-col items-start gap-3.5 self-stretch md:flex-row md:flex-wrap md:items-center md:gap-x-5 md:self-auto"
            data-apex-motion={true}
            style={rise(0.28)}
          >
            <ApexInstallCommand className="self-stretch md:self-auto" />
            <Link
              className="text-apex-paper/85 hover:text-apex-paper text-[15px] font-semibold underline-offset-[5px]"
              to={download.href}
            >
              {download.label}
            </Link>
          </div>

          <p
            className="font-label text-apex-paper/60 m-0 text-[12px] leading-[1.6] tracking-[0.02em] md:text-[12.5px]"
            data-apex-motion={true}
            style={rise(0.36)}
          >
            {requirements}
          </p>
        </div>
      </div>
    </section>
  );
};
