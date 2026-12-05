import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { KICKER_ICONS } from '~/routing/home/config/kicker-icons';
import { APEX_BYO } from '~/routing/home/data/copy';
import { formatOrdinal } from '~/routing/home/utils/format';

import { ApexAgentPlans } from './ApexAgentPlans';
import { ApexHeading } from './ApexHeading';
import { ApexKicker } from './ApexKicker';
import { ApexSection } from './ApexSection';

export interface ApexBringYourOwnProps {
  readonly className?: string;
}

/**
 * @description The "Bring the subscription you already pay for" band: the
 * pitch and its three numbered points beside the agents found on the Mac.
 */
export const ApexBringYourOwn = (
  props: ApexBringYourOwnProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { heading, kicker, lede, points } = APEX_BYO;

  // Handlers

  // Markup
  const items = points.map((point, index) => (
    <li
      className="border-apex-paper/12 text-apex-paper/80 flex items-baseline gap-3 border-t py-[13px] text-[15.5px]"
      key={point}
    >
      <span className="font-label text-apex-blue-light flex-none text-[12px]">
        {formatOrdinal(index)}
      </span>
      <span>{point}</span>
    </li>
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <ApexSection
      className={cn(
        'border-apex-paper/10 mb-24 border-y py-[72px] md:mb-32 md:py-[88px] lg:py-28',
        'bg-apex-ink-raised bg-[radial-gradient(60%_90%_at_88%_50%,color-mix(in_srgb,var(--apex-blue)_16%,transparent),transparent_62%)]',
        className,
      )}
      id="byo"
      innerClassName="flex flex-wrap items-center gap-x-20 gap-y-12"
    >
      <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-5">
        <ApexKicker icon={KICKER_ICONS.byo}>{kicker}</ApexKicker>
        <ApexHeading level="h2">{heading}</ApexHeading>
        <p className="text-apex-paper/70 m-0 max-w-[31em] text-[16.5px] text-pretty md:text-[18px]">
          {lede}
        </p>
        <ol className="border-apex-paper/12 m-0 mt-1.5 flex max-w-[31em] list-none flex-col border-b p-0">
          {items}
        </ol>
      </div>
      <ApexAgentPlans className="min-w-0 flex-[1.15_1_480px]" />
    </ApexSection>
  );
};
