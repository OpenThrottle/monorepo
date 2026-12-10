/**
 * @description OpenCode major-version detection. OpenCode 2 changed the `opencode run` flag set
 * (no `--dir`, no `--variant`, a background service that `--standalone` bypasses), so both the
 * plan-run driver and the chat backend branch their argv on the installed major. Verified shapes
 * and the per-major flag table: docs/openthrottle/opencode-stream-json-schema.md §1.
 */

import { spawnSync } from 'child_process';

/**
 * @description First OpenCode major whose `run` flags differ from v1's.
 * @public
 */
export const OPENCODE_V2_MAJOR = 2;

/** @description How long a `--version` probe may take before it counts as unknown. */
const PROBE_TIMEOUT_MS = 5_000;

/**
 * @description How long a probed major is reused, so an in-place upgrade (`opencode upgrade`,
 * `brew upgrade`) is picked up without a server restart.
 */
const CACHE_TTL_MS = 5 * 60_000;

interface CachedMajor {
  readonly major: number | undefined;
  readonly probedAt: number;
}

const majorCache = new Map<string, CachedMajor>();

/**
 * @description The major from `opencode --version` output: v1 prints a bare `1.19.6`, v2 prints
 * `opencode v2.4.1`. `undefined` when no `X.Y.Z` is present.
 * @public
 */
export const parseOpencodeMajorVersion = (
  output: string,
): number | undefined => {
  const match = /(?:^|[^\d.])v?(\d+)\.\d+\.\d+/.exec(output);
  if (match?.[1] === undefined) {
    return undefined;
  }

  return Number.parseInt(match[1], 10);
};

/** @description One uncached `<bin> --version` probe; any failure (even a throwing spawn) is unknown. */
const probeMajor = (
  bin: string,
  env: NodeJS.ProcessEnv,
): number | undefined => {
  try {
    const probe = spawnSync(bin, ['--version'], {
      encoding: 'utf-8',
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: PROBE_TIMEOUT_MS,
    });
    if (probe.error !== undefined || probe.status !== 0) {
      return undefined;
    }

    return parseOpencodeMajorVersion(`${probe.stdout}\n${probe.stderr}`);
  } catch {
    return undefined;
  }
};

/**
 * @description Runs `<bin> --version` once per {@link CACHE_TTL_MS} per binary and returns its
 * major, or `undefined` when the probe fails, times out or prints no version (callers then keep
 * the v1 flags, which is what every pre-2 install needs).
 * @public
 */
export const detectOpencodeMajorVersion = (
  bin: string,
  env: NodeJS.ProcessEnv = process.env,
): number | undefined => {
  const now = Date.now();
  const cached = majorCache.get(bin);
  if (cached !== undefined && now - cached.probedAt < CACHE_TTL_MS) {
    return cached.major;
  }

  const major = probeMajor(bin, env);
  majorCache.set(bin, { major, probedAt: now });

  return major;
};

/**
 * @description Whether a probed major takes the OpenCode 2 flag set. Unknown ⇒ v1.
 * @public
 */
export const isOpencodeV2 = (major: number | undefined): boolean => {
  return major !== undefined && major >= OPENCODE_V2_MAJOR;
};

/**
 * @description The v2 `-m` value: `provider/model#variant`, or the bare model with no variant.
 * @public
 */
export const opencodeModelReference = (
  model: string,
  variant: string | undefined,
): string => {
  return variant === undefined ? model : `${model}#${variant}`;
};

/**
 * @description Warning text for an effort dropped on v2 because no model was named — v2 carries the
 * variant inside the model reference, so there is nothing to attach it to.
 * @public
 */
export const OPENCODE_V2_VARIANT_WITHOUT_MODEL_WARNING = `opencode 2 carries reasoning effort in the model reference (-m provider/model#variant); no model is set, so the effort is ignored and opencode uses its default model and variant.`;
