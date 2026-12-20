/**
 * Tunables for the phone card's QR mark: a decorative code on a QR's grid,
 * with the gauge mark knocked out of its middle.
 */

/**
 * @description The mark's grid, in modules: `size` modules a side (a
 * version 1 QR), `finder` modules per corner eye, and a `knockout` square in
 * the middle that holds the gauge mark.
 */
export const APEX_QR = {
  finder: 7,
  knockout: 7,
  size: 21,
} as const;

export type ApexQrKey = keyof typeof APEX_QR;
export type ApexQrValue = (typeof APEX_QR)[ApexQrKey];
