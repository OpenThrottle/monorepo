import { APEX_QR } from '~/routing/home/config/qr-mark';

export interface QrModule {
  readonly x: number;
  readonly y: number;
}

/**
 * @description Whether a module falls in a corner eye (with its one-module
 * quiet border) or in the middle knockout, where no data dot is drawn.
 */
const isReserved = (x: number, y: number): boolean => {
  const { finder, knockout, size } = APEX_QR;
  const edge = finder + 1;
  const isNearStart = (value: number): boolean => {
    return value < edge;
  };
  const isNearEnd = (value: number): boolean => {
    return value >= size - edge;
  };
  const inEye =
    (isNearStart(x) && isNearStart(y)) ||
    (isNearEnd(x) && isNearStart(y)) ||
    (isNearStart(x) && isNearEnd(y));
  const knockoutStart = (size - knockout) / 2;
  const isInKnockoutSpan = (value: number): boolean => {
    return value >= knockoutStart && value < knockoutStart + knockout;
  };

  return inEye || (isInKnockoutSpan(x) && isInKnockoutSpan(y));
};

/**
 * @description Whether a module is dark, from an integer hash of its
 * position: a fixed scatter, so the server and the client draw the same
 * mark.
 */
const isDark = (x: number, y: number): boolean => {
  let hash = Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);

  return ((hash ^ (hash >>> 16)) & 1) === 1;
};

/**
 * @description The dark data modules of the QR mark, row by row: every
 * module outside the eyes and the knockout whose hash comes up dark.
 */
export const getQrModules = (): readonly QrModule[] => {
  const { size } = APEX_QR;
  const cells = Array.from({ length: size * size }, (_, index) => {
    return { x: index % size, y: Math.floor(index / size) };
  });

  return cells.filter(({ x, y }) => {
    return !isReserved(x, y) && isDark(x, y);
  });
};
