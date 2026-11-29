import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

export interface PlanRunDialogSectionProps {
  /** @description Optional control on the heading row, such as a link. */
  readonly action?: React.ReactNode;
  readonly children: React.ReactNode;
  readonly className?: string;
  readonly heading: string;

  /** @description One line under the heading saying what editing (or not) means here. */
  readonly notice: string;

  /** @description Test id of the card; the notice takes it with a `-notice` suffix. */
  readonly testId: string;
}

/**
 * @description The card shared by the Run dialog's sections, so their border, padding and
 * heading stay identical. The section is named by its heading.
 */
export const PlanRunDialogSection = (
  props: PlanRunDialogSectionProps,
): React.ReactElement => {
  const { action, children, className, heading, notice, testId } = props;

  // Hooks
  const headingId = React.useId();

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'border-border bg-muted/40 flex flex-col gap-3 rounded-lg border p-3',
        className,
      )}
      data-testid={testId}
    >
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <h3
            className="text-muted-foreground text-xs font-medium tracking-wide uppercase"
            id={headingId}
          >
            {heading}
          </h3>
          {action}
        </div>
        <p
          className="text-muted-foreground text-xs"
          data-testid={`${testId}-notice`}
        >
          {notice}
        </p>
      </header>
      {children}
    </section>
  );
};
