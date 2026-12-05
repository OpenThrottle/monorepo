import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { KICKER_ICONS } from '~/routing/home/config/kicker-icons';
import type { APEX_PRODUCT } from '~/routing/home/data/copy';
import { formatOrdinal } from '~/routing/home/utils/format';

import { ApexHeading } from './ApexHeading';
import { ApexKicker } from './ApexKicker';
import { ApexShot } from './ApexShot';

export interface ApexProductRowProps {
  readonly className?: string;
  /** Put the screenshot on the right from `md` up. */
  readonly reversed: boolean;
  readonly row: (typeof APEX_PRODUCT.rows)[number];
}

/**
 * @description One product feature: screenshot beside kicker, heading, body
 * and three numbered points. Side by side from `md`, alternating sides; on a
 * phone the text comes first and the screenshot follows.
 */
export const ApexProductRow = (
  props: ApexProductRowProps,
): React.ReactElement => {
  const { className, reversed, row } = props;

  // Hooks

  // Setup
  const direction = reversed ? 'md:flex-row-reverse' : 'md:flex-row';

  // Handlers

  // Markup
  const points = row.points.map((point, index) => (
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
    <article
      className={cn(
        'flex flex-col-reverse gap-8 md:items-center md:gap-10 lg:gap-[72px]',
        direction,
        className,
      )}
      data-testid="ApexProductRow"
    >
      <ApexShot
        alt={row.alt}
        className="min-w-0 md:flex-[1.3] lg:flex-[1.55]"
        shot={row.shot}
      />
      <div className="flex min-w-0 flex-col gap-[18px] md:flex-1">
        <ApexKicker icon={KICKER_ICONS[row.shot]}>{row.kicker}</ApexKicker>
        <ApexHeading level="h3">{row.heading}</ApexHeading>
        <p className="text-apex-paper/70 m-0 text-[16.5px] text-pretty md:text-[17px]">
          {row.body}
        </p>
        <ol className="border-apex-paper/12 m-0 mt-1.5 flex list-none flex-col border-b p-0">
          {points}
        </ol>
      </div>
    </article>
  );
};
