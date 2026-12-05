import { describe, expect, test } from 'vitest';

import { thinPolyline } from '../thinPolyline';

describe('thinPolyline', () => {
  test('keeps every stride-th vertex, starting from the first, and closes the path', () => {
    const path = 'M 0.0 0.0 L 1.0 1.0 L 2.0 2.0 L 3.0 3.0 L 4.0 4.0 Z';

    expect(thinPolyline(path, 2)).toBe('M 0.0 0.0 L 2.0 2.0 L 4.0 4.0 Z');
  });

  test('returns the same vertices for a stride of one', () => {
    const path = 'M 5.5 -1.0 L 6.5 2.0 Z';

    expect(thinPolyline(path, 1)).toBe(path);
  });
});
