import type { ExportedSymbol } from '../data/view-models';

/** @description Stable identity for a symbol, used for selection + React keys. */
export const symbolKey = (symbol: ExportedSymbol): string => {
  return `${symbol.path}|${symbol.line}|${symbol.name}|${symbol.isDefault}`;
};
