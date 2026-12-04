import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

export interface ApexKickerProps {
  readonly children: React.ReactNode;
  readonly className?: string;
}

/**
 * @description The mono, upper-case, light-blue label that sits above a
 * section or product-row heading.
 */
export const ApexKicker = (props: ApexKickerProps): React.ReactElement => {
  const { children, className } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <p
      className={cn(
        'font-label text-apex-blue-light m-0 text-[13px] tracking-[0.08em] uppercase',
        className,
      )}
      data-testid="ApexKicker"
    >
      {children}
    </p>
  );
};
