import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { APEX_AGENTS } from '~/routing/home/data/copy';

export interface ApexAgentsStripProps {
  readonly className?: string;
}

/**
 * @description A band naming the agent CLIs Apex drives, as the commands
 * you would type. Text only: no third-party marks.
 */
export const ApexAgentsStrip = (
  props: ApexAgentsStripProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { ariaLabel, commands, lede, prompt } = APEX_AGENTS;

  // Handlers

  // Markup
  const chips = commands.map((command) => (
    <li
      className="font-label border-apex-paper/16 bg-apex-paper/4 rounded-full border px-4 py-[9px] text-[14.5px]"
      key={command}
    >
      <span aria-hidden="true" className="text-apex-blue-light">
        {prompt}
      </span>{' '}
      {command}
    </li>
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <section
      className={cn('border-apex-paper/10 border-t px-5 md:px-8', className)}
      data-testid="ApexAgentsStrip"
    >
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-10 gap-y-[18px] py-[34px]">
        <p className="text-apex-paper/80 m-0 max-w-[20em] flex-[1_1_260px] text-[16px]">
          {lede}
        </p>
        <ul
          aria-label={ariaLabel}
          className="m-0 flex list-none flex-wrap gap-2.5 p-0"
        >
          {chips}
        </ul>
      </div>
    </section>
  );
};
