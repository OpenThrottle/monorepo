import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

export interface ApexHeadingProps {
  readonly children: React.ReactNode;
  readonly className?: string;
  /** `h2` for a section heading, `h3` for a product row. */
  readonly level: 'h2' | 'h3';
}

/**
 * @description An expanded-Archivo heading at the landing page's two sizes:
 * section (h2, ~30px phone to ~50px desktop) and row (h3, ~26px to ~37px).
 */
export const ApexHeading = (props: ApexHeadingProps): React.ReactElement => {
  const { children, className, level } = props;

  // Hooks

  // Setup
  const Tag = level;
  const isSection = level === 'h2';
  const sizeClassName = isSection
    ? 'text-[30px] leading-[1.02] md:text-[42px] lg:text-[50px]'
    : 'text-[26px] leading-[1.04] md:text-[29px] lg:text-[37px]';

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <Tag
      className={cn('apex-display m-0 text-balance', sizeClassName, className)}
      data-testid="ApexHeading"
    >
      {children}
    </Tag>
  );
};
