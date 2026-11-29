import { describe, expect, it } from 'vitest';

import { mapInBatches } from '../mapInBatches.ts';

describe('mapInBatches', () => {
  it('keeps input order with at most `size` calls in flight', async () => {
    let inFlight = 0;
    let peak = 0;
    const result = await mapInBatches([1, 2, 3, 4, 5], 2, async (item) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await Promise.resolve();
      inFlight -= 1;

      return item * 2;
    });

    expect(result).toEqual([2, 4, 6, 8, 10]);
    expect(peak).toBe(2);
  });

  it('is empty for no items', async () => {
    await expect(
      mapInBatches([], 2, (item) => {
        return Promise.resolve(item);
      }),
    ).resolves.toEqual([]);
  });
});
