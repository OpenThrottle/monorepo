/**
 * @description Keeps every `stride`-th vertex of an absolute `M … L … Z`
 * polyline and closes it again, so a long polyline can be drawn with fewer,
 * longer segments.
 */
export const thinPolyline = (path: string, stride: number): string => {
  const vertices = path
    .split(/[MLZ]/)
    .map((vertex) => {
      return vertex.trim();
    })
    .filter(Boolean);
  const kept = vertices.filter((_, index) => {
    return index % stride === 0;
  });

  return `M ${kept.join(' L ')} Z`;
};
