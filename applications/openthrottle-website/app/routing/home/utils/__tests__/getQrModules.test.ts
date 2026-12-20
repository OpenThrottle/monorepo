import { describe, expect, test } from 'vitest';

import { APEX_QR } from '~/routing/home/config/qr-mark';

import { getQrModules } from '../getQrModules';

describe('getQrModules', () => {
  const { finder, knockout, size } = APEX_QR;
  const modules = getQrModules();

  test('draws the same scatter every time', () => {
    expect(getQrModules()).toEqual(modules);
  });

  test('keeps dots inside the grid', () => {
    const outside = modules.filter(({ x, y }) => {
      return x < 0 || y < 0 || x >= size || y >= size;
    });

    expect(outside).toEqual([]);
  });

  test('leaves the corner eyes and their borders clear', () => {
    const edge = finder + 1;
    const inEye = modules.filter(({ x, y }) => {
      const nearStartX = x < edge;
      const nearStartY = y < edge;
      const nearEndX = x >= size - edge;
      const nearEndY = y >= size - edge;

      return (
        (nearStartX && nearStartY) ||
        (nearEndX && nearStartY) ||
        (nearStartX && nearEndY)
      );
    });

    expect(inEye).toEqual([]);
  });

  test('leaves the middle knockout clear', () => {
    const start = (size - knockout) / 2;
    const inKnockout = modules.filter(({ x, y }) => {
      return (
        x >= start && x < start + knockout && y >= start && y < start + knockout
      );
    });

    expect(inKnockout).toEqual([]);
  });

  test('reads as a code: roughly half the open modules are dark', () => {
    const open = size * size - 3 * (finder + 1) ** 2 - knockout ** 2;

    expect(modules.length / open).toBeGreaterThan(0.35);
    expect(modules.length / open).toBeLessThan(0.65);
  });
});
