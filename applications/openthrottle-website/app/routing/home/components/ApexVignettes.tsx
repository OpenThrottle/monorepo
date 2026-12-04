import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { APEX_VIGNETTES } from '~/routing/home/data/copy';

export interface ApexVignettesProps {
  readonly className?: string;
}

/**
 * @description Three small cards, each a drawn moment from the app: the push
 * approval, phone pairing and a commit's footers. One column on a phone; two
 * on a tablet with the last spanning both as a row; three on a desktop.
 */
export const ApexVignettes = (
  props: ApexVignettesProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { approval, commits, phone } = APEX_VIGNETTES;
  const card = `bg-apex-ink-card border-apex-paper/10 flex min-h-[290px] min-w-0 flex-col gap-[22px] rounded-[22px] border p-7`;
  const qrStyle: React.CSSProperties = {
    backgroundColor: 'var(--apex-paper)',
    backgroundImage: `radial-gradient(var(--apex-ink-raised) 46%, transparent 48%), linear-gradient(var(--apex-ink-raised), var(--apex-ink-raised)), linear-gradient(var(--apex-ink-raised), var(--apex-ink-raised)), linear-gradient(var(--apex-ink-raised), var(--apex-ink-raised))`,
    backgroundPosition: '0 0, 0 0, 100% 0, 0 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    backgroundSize: '6px 6px, 20px 20px, 20px 20px, 20px 20px',
  };

  // Handlers

  // Markup
  const renderText = (heading: string, body: string): React.ReactElement => {
    return (
      <div className="mt-auto flex flex-col gap-1.5">
        <h3 className="m-0 text-[21px] font-[650] tracking-[-0.02em]">
          {heading}
        </h3>
        <p className="text-apex-paper/70 m-0 text-[15.5px]">{body}</p>
      </div>
    );
  };

  const actions = approval.actions.map((action, index) => (
    <span
      className={cn(
        'rounded-lg px-[13px] py-1.5 text-[13px]',
        index === 0
          ? 'bg-apex-teal-dark font-semibold text-white'
          : 'border-apex-paper/22 border',
      )}
      key={action}
    >
      {action}
    </span>
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3',
        className,
      )}
      data-testid="ApexVignettes"
    >
      <article className={card}>
        <div
          aria-hidden="true"
          className="border-apex-blue-light/60 bg-apex-blue/9 flex flex-col gap-2.5 rounded-[14px] border p-3.5"
        >
          <span className="font-label text-[13px] [overflow-wrap:anywhere]">
            {approval.command}
          </span>
          <span className="flex flex-wrap gap-2">{actions}</span>
        </div>
        {renderText(approval.heading, approval.body)}
      </article>

      <article className={card}>
        <div className="flex items-center gap-[18px]">
          <div
            aria-hidden="true"
            className="bg-apex-paper size-[84px] flex-none rounded-xl p-[9px]"
          >
            <div className="size-full" style={qrStyle} />
          </div>
          <p className="text-apex-paper/80 m-0 text-[15px] leading-[1.4]">
            {phone.caption.first}
            <br />
            {phone.caption.second}
          </p>
        </div>
        {renderText(phone.heading, phone.body)}
      </article>

      <article
        className={cn(
          card,
          'md:col-span-2 md:flex-row md:items-center lg:col-span-1 lg:flex-col lg:items-stretch',
        )}
      >
        <div
          aria-hidden="true"
          className="font-label border-apex-paper/10 bg-apex-ink-void min-w-0 overflow-x-auto rounded-xl border px-4 py-3.5 text-[13px] leading-[1.8] whitespace-nowrap md:flex-1 lg:flex-none"
        >
          <div className="text-apex-paper/60">{commits.lines.subject}</div>
          <div>
            <span className="text-apex-teal">{commits.lines.planLabel}</span>{' '}
            {commits.lines.planId}
          </div>
          <div>
            <span className="text-apex-teal">{commits.lines.taskLabel}</span>{' '}
            {commits.lines.taskId}
          </div>
        </div>
        <div className="flex md:flex-1 lg:mt-auto lg:flex-none">
          {renderText(commits.heading, commits.body)}
        </div>
      </article>
    </div>
  );
};
