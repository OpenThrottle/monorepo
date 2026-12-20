import { cn } from '@openthrottle/react-router-shadcn';
import { OpenThrottleClipboard } from '@openthrottle/react-router-ui';
import * as React from 'react';

import { APEX_INSTALL } from '~/routing/home/data/copy';

export interface ApexInstallCommandProps {
  readonly className?: string;
}

/**
 * @description The Homebrew command in a terminal-style box with a Copy
 * button. Wraps onto two lines on a phone rather than scrolling sideways.
 */
export const ApexInstallCommand = (
  props: ApexInstallCommandProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { command, copied, copy, copyLabel, prompt } = APEX_INSTALL;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      className={cn(
        'font-label bg-apex-ink-deep border-apex-paper/18 flex items-center gap-2.5 rounded-[14px] border py-2 pr-2 pl-3.5 text-[13px] leading-[1.45] shadow-[0_18px_40px_-18px_color-mix(in_srgb,var(--apex-blue)_55%,transparent)] md:gap-3.5 md:pl-[18px] md:text-[15px]',
        className,
      )}
      data-testid="ApexInstallCommand"
    >
      <span aria-hidden="true" className="text-apex-blue-light">
        {prompt}
      </span>
      <code className="min-w-0 flex-1 font-[inherit] [overflow-wrap:anywhere]">
        {command}
      </code>
      <OpenThrottleClipboard
        ariaLabel={copyLabel}
        className="bg-apex-blue-action font-body min-h-11 flex-none rounded-[9px] border-0 px-4 text-[13px] font-semibold text-white"
        copiedLabel={copied}
        label={copy}
        text={command}
      />
    </div>
  );
};
