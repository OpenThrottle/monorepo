import { cn } from '@openthrottle/react-router-shadcn';
import type { LucideIcon } from 'lucide-react';
import * as React from 'react';

export interface ApexKickerProps {
  readonly children: React.ReactNode;
  readonly className?: string;
  /** Drawn before the label; decorative. */
  readonly icon: LucideIcon | undefined;
}

/**
 * @description The mono, upper-case, light-blue label that sits above a
 * section or product-row heading, led by the section's icon.
 */
export const ApexKicker = (props: ApexKickerProps): React.ReactElement => {
  const { children, className, icon: Icon } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <p
      className={cn(
        'font-label text-apex-blue-light m-0 flex items-center gap-2 text-[13px] tracking-[0.08em] uppercase',
        className,
      )}
      data-testid="ApexKicker"
    >
      {Icon && (
        <Icon
          aria-hidden="true"
          className="size-[15px] flex-none"
          strokeWidth={1.75}
        />
      )}
      {children}
    </p>
  );
};
