import { HERO_DIAL } from '~/routing/home/config/hero-motion';

/**
 * @description Where a scale label sits, as `left`/`top` percentages of the
 * dial. Labels are spread evenly over the arc, so the first lands on its
 * start and the last on its end; angles run clockwise from 12 o'clock.
 */
export const getDialLabelPosition = (
  index: number,
  count: number,
): { readonly left: string; readonly top: string } => {
  const { arcDegrees, labelRadius, startDegrees } = HERO_DIAL;
  const step = count > 1 ? arcDegrees / (count - 1) : 0;
  const radians = ((startDegrees + step * index) * Math.PI) / 180;
  const left = 50 + labelRadius * Math.sin(radians);
  const top = 50 - labelRadius * Math.cos(radians);

  return { left: `${left.toFixed(2)}%`, top: `${top.toFixed(2)}%` };
};
