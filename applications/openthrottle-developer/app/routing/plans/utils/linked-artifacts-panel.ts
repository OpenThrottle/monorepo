/**
 * @description Date-scalar helpers for {@link LinkedArtifactsPanel}. The
 * GraphQL Date scalar arrives as epoch millis (number) or an ISO string; these
 * coerce, order, and format it. Hoisted out of the component per
 * component-primitive-shape R4.
 */

import { formatRelativeFromIso } from '~/routing/prompts/utils/utils.prompts';

/** @description Coerce the Date scalar (number epoch millis | string) to a Date; matches the TaskDetails pattern. */
export const toDate = (value: number | string): Date => {
  return typeof value === 'number' ? new Date(value) : new Date(String(value));
};

/** @description Millis for sorting; invalid dates sort as 0. */
export const toMillis = (value: number | string): number => {
  const time = toDate(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

/** @description Locale-formatted producedAt; falls back to the raw value when unparsable. */
export const formatProducedAt = (value: number | string): string => {
  const date = toDate(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
};

/**
 * @description Relative label ("3 hours ago") for a Date-scalar value. Delegates to the
 * app's existing `formatRelativeFromIso` rather than adding a third relative
 * formatter to the codebase; this only adapts the number|string scalar to the
 * ISO string that helper expects.
 */
export const formatProducedAtRelative = (value: number | string): string => {
  const date = toDate(value);

  return Number.isNaN(date.getTime())
    ? String(value)
    : formatRelativeFromIso(date.toISOString());
};
