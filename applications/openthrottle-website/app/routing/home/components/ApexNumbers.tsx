import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { APEX_NUMBERS } from '~/routing/home/data/copy';

export interface ApexNumbersProps {
  readonly className?: string;
}

/**
 * @description Three measured numbers in a ruled band: one column each from
 * `md`, stacked with dividers on a phone.
 */
export const ApexNumbers = (props: ApexNumbersProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup
  const items = APEX_NUMBERS.map((item) => (
    <div
      className="border-apex-paper/10 flex flex-col gap-3 border-t py-9 first:border-t-0 md:border-t-0 md:py-11"
      key={item.value}
    >
      <dt className="apex-display text-[50px] leading-none tabular-nums">
        {item.value}
        {item.unit && (
          <span className="font-label text-apex-blue-light text-[19px] font-medium tracking-normal">
            {' '}
            {item.unit}
          </span>
        )}
      </dt>
      <dd className="text-apex-paper/70 m-0 max-w-[22em] text-[15.5px]">
        {item.body}
      </dd>
    </div>
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <section
      className={cn('border-apex-paper/10 border-y px-5 md:px-8', className)}
      data-testid="ApexNumbers"
    >
      <dl className="mx-auto my-0 grid max-w-[1200px] grid-cols-1 md:grid-cols-3 md:gap-x-12">
        {items}
      </dl>
    </section>
  );
};
