import { describe, expect, it } from 'vitest';

import { addDaysToDate } from '../addDaysToDate.ts';

describe('addDaysToDate', () => {
  it('adds days within a month and across month and year ends', () => {
    expect(addDaysToDate('2026-11-28', 0)).toBe('2026-11-28');
    expect(addDaysToDate('2026-11-28', 14)).toBe('2026-12-12');
    expect(addDaysToDate('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('is not moved by a daylight-saving change', () => {
    expect(addDaysToDate('2026-11-01', 1)).toBe('2026-11-02');
    expect(addDaysToDate('2026-03-08', 1)).toBe('2026-03-09');
  });
});
