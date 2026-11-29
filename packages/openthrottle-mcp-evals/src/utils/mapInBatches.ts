/**
 * @description Maps `items` through `map`, at most `size` calls in flight, keeping input order. One
 * batch finishes before the next starts, so a replay over hundreds of trajectories neither floods
 * the server nor holds every document in memory at once.
 * @public
 */
export const mapInBatches = async <TItem, TResult>(
  items: readonly TItem[],
  size: number,
  map: (item: TItem) => Promise<TResult>,
): Promise<readonly TResult[]> => {
  if (items.length === 0) {
    return [];
  }

  const step = Math.max(1, size);
  const head = await Promise.all(items.slice(0, step).map(map));
  const tail = await mapInBatches(items.slice(step), step, map);

  return [...head, ...tail];
};
