/**
 * @description A list position as the page's two-digit ordinal: `0` → `01`.
 */
export const formatOrdinal = (index: number): string => {
  return String(index + 1).padStart(2, '0');
};
