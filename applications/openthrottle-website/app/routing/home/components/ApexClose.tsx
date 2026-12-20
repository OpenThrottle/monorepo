import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { Link } from 'react-router';

import { BrandLogo } from '~/global/components/BrandLogo';
import { APEX_CLOSE } from '~/routing/home/data/copy';

import { ApexInstallCommand } from './ApexInstallCommand';

export interface ApexCloseProps {
  readonly className?: string;
}

/**
 * @description The closing band: the mark, "Install once.", the brew command
 * and the .dmg download. Its glow reaches below the band, behind the footer,
 * so the page should be an isolated stacking context.
 */
export const ApexClose = (props: ApexCloseProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { download, heading, note } = APEX_CLOSE;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <section
      className={cn(
        'border-apex-paper/10 relative border-t px-5 md:px-8',
        className,
      )}
      data-testid="ApexClose"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -bottom-24 -z-10 bg-[radial-gradient(70%_120%_at_50%_110%,color-mix(in_srgb,var(--apex-blue)_36%,transparent),transparent_62%)]"
      />
      <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-8 pt-24 pb-20 text-center md:pt-[120px] md:pb-[104px]">
        <BrandLogo
          className="text-[64px] md:text-[72px]"
          withWordmark={false}
        />
        <h2 className="apex-display m-0 text-[68px] leading-[0.96] md:text-[88px] lg:text-[72px]">
          {heading}
          <span className="text-brand">.</span>
        </h2>
        <ApexInstallCommand className="w-full md:w-auto" />
        <div className="text-apex-paper/65 flex flex-col items-center gap-4 text-[15.5px] md:flex-row">
          <span>{note}</span>
          <Link
            className="bg-apex-blue-action inline-flex min-h-11 items-center rounded-full px-5 text-[15px] font-semibold text-white no-underline"
            data-testid="ApexCloseDownload"
            to={download.href}
          >
            {download.label}
          </Link>
          {/* <Link
            className="bg-apex-blue-action inline-flex min-h-11 items-center rounded-full px-5 text-[15px] font-semibold text-white no-underline"
            data-testid="ApexCloseCta"
            to={cta.href}
          >
            {cta.label}
          </Link> */}
        </div>
      </div>
    </section>
  );
};
