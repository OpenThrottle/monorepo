import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

export interface ApexSectionProps {
  readonly children: React.ReactNode;
  /** Classes for the full-bleed band (padding, background, borders). */
  readonly className?: string;
  /** In-page anchor the nav links to. */
  readonly id?: string;
  /** Classes for the centred 1200px column inside the band. */
  readonly innerClassName?: string;
}

/**
 * @description The landing page's section shell: a full-bleed band with the
 * page gutter (20px phone, 32px from `md`) around a centred 1200px column.
 */
export const ApexSection = (props: ApexSectionProps): React.ReactElement => {
  const { children, className, id, innerClassName } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <section
      className={cn('px-5 md:px-8', className)}
      data-testid="ApexSection"
      id={id}
    >
      <div className={cn('mx-auto max-w-[1200px]', innerClassName)}>
        {children}
      </div>
    </section>
  );
};
