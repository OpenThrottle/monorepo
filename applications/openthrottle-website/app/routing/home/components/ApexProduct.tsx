import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { APEX_PRODUCT } from '~/routing/home/data/copy';

import { ApexHeading } from './ApexHeading';
import { ApexProductRow } from './ApexProductRow';
import { ApexSection } from './ApexSection';
import { ApexVignettes } from './ApexVignettes';

export interface ApexProductProps {
  readonly className?: string;
}

/**
 * @description The `#product` section: its heading, the three alternating
 * feature rows and the three vignette cards.
 */
export const ApexProduct = (props: ApexProductProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup
  const rows = APEX_PRODUCT.rows.map((row, index) => (
    <ApexProductRow key={row.kicker} reversed={index % 2 === 1} row={row} />
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <ApexSection
      className={cn('pb-24 md:pb-32', className)}
      id="product"
      innerClassName="flex flex-col gap-16 md:gap-20 lg:gap-28"
    >
      <ApexHeading className="max-w-[15em]" level="h2">
        {APEX_PRODUCT.heading}
      </ApexHeading>
      {rows}
      <ApexVignettes />
    </ApexSection>
  );
};
