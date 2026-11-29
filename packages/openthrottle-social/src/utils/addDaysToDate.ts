/**
 * @description `date` (`YYYY-MM-DD`) moved by `days` calendar days. Calendar arithmetic, not
 * 24-hour steps, so a daylight-saving change cannot shift the answer by a day.
 * @public
 */
export const addDaysToDate = (date: string, days: number): string => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);

  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
};
