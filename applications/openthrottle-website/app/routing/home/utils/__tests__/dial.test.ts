import { describe, expect, test } from 'vitest';

import { getDialLabelPosition } from '../dial';

describe('getDialLabelPosition', () => {
  test('starts bottom-left and ends bottom-right of the 270° arc', () => {
    expect(getDialLabelPosition(0, 7)).toEqual({
      left: '26.31%',
      top: '73.69%',
    });
    expect(getDialLabelPosition(6, 7)).toEqual({
      left: '73.69%',
      top: '73.69%',
    });
  });

  test('puts the middle label at 12 o’clock', () => {
    expect(getDialLabelPosition(3, 7)).toEqual({
      left: '50.00%',
      top: '16.50%',
    });
  });

  describe('with a single label', () => {
    test('places it on the arc start', () => {
      expect(getDialLabelPosition(0, 1)).toEqual(getDialLabelPosition(0, 7));
    });
  });
});
