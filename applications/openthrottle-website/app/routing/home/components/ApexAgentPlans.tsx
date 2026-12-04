import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { APEX_AGENTS, APEX_BYO } from '~/routing/home/data/copy';

export interface ApexAgentPlansProps {
  readonly className?: string;
}

/**
 * @description The "Found on this Mac" card: each detected agent CLI with
 * the plan it bills to, then the per-thread agent, model and effort picker
 * as it appears in the app. Illustrative, not interactive.
 */
export const ApexAgentPlans = (
  props: ApexAgentPlansProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { found, note, picker } = APEX_BYO;
  const chevron = `border-apex-paper/60 size-1.5 -translate-y-0.5 rotate-45 border-r-[1.5px] border-b-[1.5px]`;

  // Handlers

  // Markup
  const rows = found.agents.map((agent) => (
    <li
      className="border-apex-paper/10 flex flex-wrap items-center gap-x-[18px] gap-y-1.5 border-t px-5 py-4"
      key={agent.command}
    >
      <span className="font-label flex-[0_0_96px] text-[14px]">
        <span aria-hidden="true" className="text-apex-blue-light">
          {APEX_AGENTS.prompt}{' '}
        </span>
        {agent.command}
      </span>
      <span className="min-w-0 flex-[1_1_120px] text-[16px] font-semibold">
        {agent.name}
      </span>
      <span className="text-apex-paper/70 text-[14.5px]">{agent.plan}</span>
      <span className="font-label text-apex-teal flex items-center gap-[7px] text-[12px]">
        <span
          aria-hidden="true"
          className="bg-apex-teal-deep size-[7px] rounded-full"
        />
        {found.status}
      </span>
    </li>
  ));

  const options = picker.options.map((option, index) => (
    <span
      className={cn(
        'border-apex-paper/16 bg-apex-paper/4 flex items-center gap-[7px] rounded-[9px] border px-3 py-2 text-[14px] font-medium',
        index === 0 ? 'text-apex-paper' : 'text-apex-paper/80',
      )}
      key={option}
    >
      {option}
      <span aria-hidden="true" className={chevron} />
    </span>
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      className={cn('flex flex-col gap-4', className)}
      data-testid="ApexAgentPlans"
    >
      <div className="border-apex-paper/14 bg-apex-ink overflow-hidden rounded-[18px] border shadow-[0_40px_90px_-40px_color-mix(in_srgb,var(--apex-blue)_50%,transparent)]">
        <div className="bg-apex-ink-chrome font-label text-apex-paper/60 flex justify-between gap-4 px-5 py-[13px] text-[11.5px] tracking-[0.06em] uppercase">
          <span>{found.heading}</span>
          <span>{found.planHeading}</span>
        </div>
        <ul aria-label={found.heading} className="m-0 list-none p-0">
          {rows}
        </ul>
      </div>
      <div className="border-apex-paper/14 bg-apex-ink flex flex-wrap items-center gap-2.5 rounded-[14px] border px-4 py-3.5">
        <span className="text-apex-paper/60 mr-1 text-[13px]">
          {picker.label}
        </span>
        {options}
      </div>
      <p className="font-label text-apex-paper/60 m-0 px-1 text-[12.5px]">
        {note}
      </p>
    </div>
  );
};
