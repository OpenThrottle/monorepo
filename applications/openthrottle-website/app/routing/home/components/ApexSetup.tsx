import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { KICKER_ICONS } from '~/routing/home/config/kicker-icons';
import { APEX_SETUP } from '~/routing/home/data/copy';

import { ApexHeading } from './ApexHeading';
import { ApexInstaller } from './ApexInstaller';
import { ApexKicker } from './ApexKicker';
import { ApexSection } from './ApexSection';

export interface ApexSetupProps {
  readonly className?: string;
}

/**
 * @description The `#install` section: the drag-to-Applications installer
 * beside the three things it puts on your Mac. Side by side on a desktop,
 * stacked below it.
 */
export const ApexSetup = (props: ApexSetupProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { footnote, heading, kicker, lede, parts } = APEX_SETUP;

  // Handlers

  // Markup
  const rows = parts.map((part) => (
    <div
      className="border-apex-paper/12 first:border-apex-paper/22 flex flex-wrap gap-x-7 gap-y-1.5 border-t py-[22px]"
      key={part.name}
    >
      <dt className="font-label flex-[0_0_170px] text-[15px] font-medium">
        {part.name}
      </dt>
      <dd className="m-0 flex min-w-0 flex-[1_1_220px] flex-col gap-1">
        <span className="text-[18px] font-[650] tracking-[-0.01em]">
          {part.title}
        </span>
        <span className="text-apex-paper/70 text-[15px]">{part.body}</span>
      </dd>
    </div>
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <ApexSection
      className={cn('py-[72px] md:py-24 lg:py-32', className)}
      id="install"
      innerClassName="flex flex-col gap-10 md:gap-[60px]"
    >
      <div className="flex max-w-[46em] flex-col gap-5">
        <ApexKicker icon={KICKER_ICONS.setup}>{kicker}</ApexKicker>
        <ApexHeading level="h2">{heading}</ApexHeading>
        <p className="text-apex-paper/70 m-0 max-w-[34em] text-[16.5px] text-pretty md:text-[18px]">
          {lede}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-[72px] gap-y-12">
        <ApexInstaller className="min-w-0 flex-[1.2_1_480px]" />
        <div className="flex min-w-0 flex-[1_1_380px] flex-col">
          <dl className="border-apex-paper/22 m-0 border-b">{rows}</dl>
          <p className="font-label text-apex-paper/60 m-0 pt-5 text-[13.5px]">
            {footnote}
          </p>
        </div>
      </div>
    </ApexSection>
  );
};
