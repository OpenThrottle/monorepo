import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { APEX_APP_WINDOW } from '~/routing/home/data/copy';
import { PRODUCT_SHOTS } from '~/routing/home/data/product-shots';

export interface ApexAppWindowProps {
  readonly className?: string;
}

/**
 * @description The full app window under the hero, lifting in over a
 * breathing glow. The first screenshot on the page, so it loads eagerly.
 */
export const ApexAppWindow = (
  props: ApexAppWindowProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { height, src, width } = PRODUCT_SHOTS.appWindow;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <section
      className={cn('px-5 pt-2 md:px-8 md:pt-4 lg:pt-14', className)}
      data-testid="ApexAppWindow"
    >
      <div className="relative mx-auto max-w-[1200px] pb-14 md:pb-24">
        <div
          aria-hidden="true"
          className="animate-apex-breathe absolute inset-x-[8%] bottom-10 h-[180px] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--apex-blue)_42%,transparent),transparent)] blur-[50px] motion-reduce:animate-none"
        />
        <img
          alt={APEX_APP_WINDOW.alt}
          className="animate-apex-lift relative block h-auto w-full drop-shadow-[0_28px_44px_rgba(0,0,0,0.55)] motion-reduce:animate-none"
          decoding="async"
          fetchPriority="high"
          height={height}
          src={src}
          width={width}
        />
      </div>
    </section>
  );
};
