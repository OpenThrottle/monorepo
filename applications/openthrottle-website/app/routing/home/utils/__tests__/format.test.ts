import { describe, expect, test } from 'vitest';

import { formatOrdinal } from '../format';

describe('formatOrdinal', () => {
  test('pads a single-digit position to two digits, counting from one', () => {
    expect(formatOrdinal(0)).toBe('01');
    expect(formatOrdinal(8)).toBe('09');
  });

  test('leaves a two-digit position as it is', () => {
    expect(formatOrdinal(11)).toBe('12');
  });
});
