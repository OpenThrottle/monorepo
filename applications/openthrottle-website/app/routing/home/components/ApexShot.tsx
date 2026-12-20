import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { PRODUCT_SHOTS } from '~/routing/home/data/product-shots';

export interface ApexShotProps {
  readonly alt: string;
  readonly className?: string;
  readonly shot: keyof typeof PRODUCT_SHOTS;
}

/**
 * @description An app screenshot in a rounded frame over a soft blue glow,
 * cropped to the part a product row talks about. Sized up front from its
 * intrinsic width and height, so it never shifts the layout as it loads.
 */
export const ApexShot = (props: ApexShotProps): React.ReactElement => {
  const { alt, className, shot } = props;

  // Hooks

  // Setup
  const { aspect, crop, height, src, width } = PRODUCT_SHOTS[shot];
  const fillStyle: React.CSSProperties = { width: '100%' };
  const cropStyle: React.CSSProperties = { ...crop, position: 'absolute' };
  const imageStyle = crop ? cropStyle : fillStyle;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div className={cn('relative', className)} data-testid="ApexShot">
      <div
        aria-hidden="true"
        className="absolute inset-x-[6%] top-[12%] -bottom-[4%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--apex-blue)_34%,transparent),transparent)] blur-[46px]"
      />
      <div
        className="border-apex-paper/16 bg-apex-ink-void relative overflow-hidden rounded-[18px] border shadow-[0_40px_70px_-30px_rgba(0,0,0,0.9)]"
        style={{ aspectRatio: aspect }}
      >
        <img
          alt={alt}
          className="block h-auto max-w-none"
          decoding="async"
          height={height}
          loading="lazy"
          src={src}
          style={imageStyle}
          width={width}
        />
      </div>
    </div>
  );
};
