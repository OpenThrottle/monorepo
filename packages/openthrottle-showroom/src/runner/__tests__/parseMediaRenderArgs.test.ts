import { describe, expect, it } from 'vitest';

import { parseMediaRenderArgs } from '../parseMediaRenderArgs.ts';

describe('parseMediaRenderArgs', () => {
  it('defaults to 14 days and the showroom ports', () => {
    expect(parseMediaRenderArgs(['--plan', 'p'])).toEqual({
      ok: true,
      value: { days: 14, developerPort: undefined, serverPort: undefined },
    });
  });

  it('reads --days and both port overrides, spaced or with =', () => {
    expect(
      parseMediaRenderArgs([
        '--days',
        '30',
        '--developer-port=7300',
        '--server-port',
        '7301',
      ]),
    ).toEqual({
      ok: true,
      value: { days: 30, developerPort: 7300, serverPort: 7301 },
    });
  });

  it('names the flag when a value is not a whole number in range', () => {
    const days = parseMediaRenderArgs(['--days', 'soon']);
    const port = parseMediaRenderArgs(['--server-port', '80']);

    expect(days.ok).toBe(false);
    expect(!days.ok && days.error).toContain('--days');
    expect(port.ok).toBe(false);
    expect(!port.ok && port.error).toContain('--server-port');
  });
});
