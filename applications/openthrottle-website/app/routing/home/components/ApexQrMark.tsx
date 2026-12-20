import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import {
  BRAND_MARK_PATHS,
  BRAND_MARK_VIEW_BOX,
} from '~/global/data/brand-mark';
import { APEX_QR } from '~/routing/home/config/qr-mark';
import { getQrModules } from '~/routing/home/utils/getQrModules';

export interface ApexQrMarkProps {
  readonly className: string | undefined;
}

/**
 * @description A decorative QR code in the brand: round data dots, rounded
 * corner eyes with blue pupils, and the gauge mark knocked out of the middle.
 * It encodes nothing, so it is hidden from assistive tech.
 */
export const ApexQrMark = (props: ApexQrMarkProps): React.ReactElement => {
  const { className } = props;

  // Hooks
  const modules = React.useMemo(() => {
    return getQrModules();
  }, []);

  // Setup
  const { finder, knockout, size } = APEX_QR;
  const corners = [
    { x: 0, y: 0 },
    { x: size - finder, y: 0 },
    { x: 0, y: size - finder },
  ];
  const [, , markWidth = 1, markHeight = 1] =
    BRAND_MARK_VIEW_BOX.split(' ').map(Number);
  const knockoutStart = (size - knockout) / 2;
  const logoWidth = knockout - 1;
  const logoHeight = (logoWidth * markHeight) / markWidth;

  // Handlers

  // Markup
  const dots = modules.map(({ x, y }) => (
    <circle
      className="fill-apex-ink-raised"
      cx={x + 0.5}
      cy={y + 0.5}
      key={`${x}-${y}`}
      r={0.42}
    />
  ));

  const eyes = corners.map(({ x, y }) => (
    <g key={`${x}-${y}`}>
      <rect
        className="stroke-apex-ink-raised fill-none"
        height={finder - 1}
        rx={1.9}
        strokeWidth={1}
        width={finder - 1}
        x={x + 0.5}
        y={y + 0.5}
      />
      <rect
        className="fill-apex-blue"
        height={finder - 4}
        rx={0.9}
        width={finder - 4}
        x={x + 2}
        y={y + 2}
      />
    </g>
  ));

  const marks = BRAND_MARK_PATHS.map((path) => <path d={path} key={path} />);

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <svg
      aria-hidden="true"
      className={cn('block', className)}
      data-testid="ApexQrMark"
      viewBox={`0 0 ${size} ${size}`}
    >
      {dots}
      {eyes}
      <svg
        className="fill-apex-blue"
        data-testid="ApexQrMarkLogo"
        height={logoHeight}
        viewBox={BRAND_MARK_VIEW_BOX}
        width={logoWidth}
        x={knockoutStart + 0.5}
        y={knockoutStart + (knockout - logoHeight) / 2}
      >
        {marks}
      </svg>
    </svg>
  );
};
