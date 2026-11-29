import type { Result } from '@openthrottle/openthrottle-social';
import { readFlag } from '@openthrottle/openthrottle-social';

/** @description What `social:media-render` reads beyond the shared config. */
export interface MediaRenderArgs {
  /** @description How many days ahead of today (inclusive) to render for. */
  readonly days: number;
  /** @description `undefined` lets the showroom pick its default. */
  readonly developerPort: number | undefined;
  /** @description `undefined` lets the showroom pick its default. */
  readonly serverPort: number | undefined;
}

/** @description The default look-ahead, in days. */
export const DEFAULT_RENDER_DAYS = 14;

const readInteger = (
  argv: readonly string[],
  name: string,
  range: { readonly max: number; readonly min: number },
): Result<number | undefined, string> => {
  const raw = readFlag(argv, name);

  if (raw === undefined) {
    return { ok: true, value: undefined };
  }

  const value = Number(raw);
  const isValid = /^\d+$/.test(raw) && value >= range.min && value <= range.max;

  if (!isValid) {
    return {
      error: `${name} must be a whole number from ${range.min} to ${range.max} (got "${raw}")`,
      ok: false,
    };
  }

  return { ok: true, value };
};

/**
 * @description Read `--days`, `--developer-port` and `--server-port`. A bad value is an error
 * naming the flag, never a silent default.
 */
export const parseMediaRenderArgs = (
  argv: readonly string[],
): Result<MediaRenderArgs, string> => {
  const days = readInteger(argv, '--days', { max: 365, min: 0 });
  const developerPort = readInteger(argv, '--developer-port', {
    max: 65_535,
    min: 1024,
  });
  const serverPort = readInteger(argv, '--server-port', {
    max: 65_535,
    min: 1024,
  });

  if (!days.ok) {
    return days;
  }

  if (!developerPort.ok) {
    return developerPort;
  }

  if (!serverPort.ok) {
    return serverPort;
  }

  return {
    ok: true,
    value: {
      days: days.value ?? DEFAULT_RENDER_DAYS,
      developerPort: developerPort.value,
      serverPort: serverPort.value,
    },
  };
};
