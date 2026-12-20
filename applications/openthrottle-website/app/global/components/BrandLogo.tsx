import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import {
  BRAND_MARK_PATHS,
  BRAND_MARK_VIEW_BOX,
} from '~/global/data/brand-mark';
import { BRAND_LOGO } from '~/global/data/copy';

export interface BrandLogoProps {
  readonly className?: string;
  /** Show the "OpenThrottle" wordmark beside the gauge mark. */
  readonly withWordmark: boolean;
}

/**
 * @description The gauge mark (always brand blue), optionally followed by the
 * two-tone wordmark. Sized in `em`, so it scales with the caller's font size.
 * The mark is decorative beside the wordmark; on its own it carries the label.
 */
export const BrandLogo = (props: BrandLogoProps): React.ReactElement => {
  const { className, withWordmark } = props;

  // Hooks

  // Setup
  const { first, label, second } = BRAND_LOGO;
  const markHidden = withWordmark ? true : undefined;
  const markLabel = withWordmark ? undefined : label;
  const markRole = withWordmark ? undefined : 'img';

  // Handlers

  // Markup
  const mark = (
    <svg
      aria-hidden={markHidden}
      aria-label={markLabel}
      className="text-brand h-[1.05em] w-auto shrink-0"
      data-testid="BrandLogoMark"
      fill="currentColor"
      role={markRole}
      viewBox={BRAND_MARK_VIEW_BOX}
    >
      {BRAND_MARK_PATHS.map((d) => (
        <path d={d} key={d} />
      ))}
    </svg>
  );

  // Life Cycle

  // 🔌 Short Circuit
  if (!withWordmark) {
    return (
      <span className={cn('inline-flex', className)} data-testid="BrandLogo">
        {mark}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-[0.42em] font-bold tracking-[-0.03em] whitespace-nowrap',
        className,
      )}
      data-testid="BrandLogo"
    >
      {mark}
      <span>
        {first}
        <span className="text-brand">{second}</span>
      </span>
    </span>
  );
};
