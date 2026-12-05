import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { BrandLogo } from '~/global/components/BrandLogo';
import { APEX_SETUP } from '~/routing/home/data/copy';

export interface ApexInstallerProps {
  readonly className?: string;
}

/**
 * @description A drawn macOS disk-image window: the app icon nudging toward
 * the Applications folder along a marching dashed arrow. One image to
 * assistive tech; the motion stops when reduced motion is on.
 */
export const ApexInstaller = (
  props: ApexInstallerProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { appLabel, ariaLabel, file, folderLabel, note, title } =
    APEX_SETUP.installer;
  const light = 'bg-apex-paper/20 size-3 rounded-full';

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      aria-label={ariaLabel}
      className={cn(
        'border-apex-paper/14 bg-apex-ink-card overflow-hidden rounded-2xl border shadow-[0_40px_110px_-40px_color-mix(in_srgb,var(--apex-blue)_60%,transparent),0_0_0_1px_rgba(0,0,0,0.5)]',
        className,
      )}
      data-testid="ApexInstaller"
      role="img"
    >
      <div className="bg-apex-ink-chrome border-apex-paper/9 flex h-11 items-center gap-2 border-b px-4">
        <span className={light} />
        <span className={light} />
        <span className={light} />
        <span className="text-apex-paper/65 flex-1 pr-[52px] text-center text-[13px] font-medium">
          {title}
        </span>
      </div>
      <div className="flex items-center justify-center gap-[clamp(16px,4vw,56px)] bg-[linear-gradient(color-mix(in_srgb,var(--apex-paper)_3.5%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_srgb,var(--apex-paper)_3.5%,transparent)_1px,transparent_1px)] bg-[size:32px_32px] bg-center px-6 pt-12 pb-14 md:pt-[72px] md:pb-20">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-apex-nudge border-apex-paper/20 relative flex size-24 items-center justify-center rounded-[22px] border bg-[linear-gradient(160deg,var(--apex-ink-line),var(--apex-ink))] text-[60px] shadow-[0_24px_40px_-14px_rgba(0,0,0,0.8),inset_0_1px_0_color-mix(in_srgb,var(--apex-paper)_14%,transparent)] motion-reduce:animate-none md:size-[132px] md:rounded-[30px] md:text-[84px]">
            <BrandLogo className="-mt-[0.04em]" withWordmark={false} />
          </div>
          <span className="text-[14px] font-semibold">{appLabel}</span>
        </div>
        <svg
          aria-hidden="true"
          className="mb-9 min-w-10 flex-[0_1_120px]"
          fill="none"
          height="24"
          viewBox="0 0 120 24"
          width="120"
        >
          <path
            className="animate-apex-march motion-reduce:animate-none"
            d="M2 12h104"
            stroke="var(--apex-paper)"
            strokeDasharray="2 9"
            strokeLinecap="round"
            strokeOpacity="0.5"
            strokeWidth="2"
          />
          <path
            d="M104 4l10 8-10 8"
            stroke="var(--apex-paper)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.8"
            strokeWidth="2"
          />
        </svg>
        <div className="flex flex-col items-center gap-4">
          <div className="flex size-24 items-center justify-center md:size-[132px]">
            <div className="relative h-[72px] w-[94px] md:h-[98px] md:w-32">
              <div className="bg-apex-teal-dark absolute top-0 left-0 h-[22px] w-[42%] rounded-t-[9px]" />
              <div className="absolute inset-x-0 top-3 bottom-0 rounded-xl bg-[linear-gradient(180deg,var(--apex-teal-mid),var(--apex-teal-dark))] shadow-[0_24px_40px_-14px_rgba(0,0,0,0.8),inset_0_1px_0_color-mix(in_srgb,var(--apex-paper)_25%,transparent)]" />
            </div>
          </div>
          <span className="text-[14px] font-semibold">{folderLabel}</span>
        </div>
      </div>
      <div className="border-apex-paper/9 bg-apex-ink-raised font-label text-apex-paper/60 flex flex-wrap justify-between gap-x-6 gap-y-1.5 border-t px-[18px] py-3.5 text-[12.5px]">
        <span>{file}</span>
        <span>{note}</span>
      </div>
    </div>
  );
};
