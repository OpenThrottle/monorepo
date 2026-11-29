export const AUTH_COOKIE_MAX_AGE_DAYS = 7;

/**
 * @description Default cookie `Path` attribute. Shared across all four consuming apps.
 * Extension point: if per-app divergence is ever needed, pass an override
 * through `AuthCookieOptions` rather than editing this default.
 */
export const AUTH_COOKIE_PATH = '/';

/**
 * @description Default cookie `SameSite` attribute. Shared across all four consuming apps.
 * Extension point: if an app needs `Strict`, pass an override through
 * `AuthCookieOptions` rather than editing this default.
 */
export const AUTH_COOKIE_SAME_SITE = 'Lax';

interface WindowEnv {
  APP_NAME?: string;
}

/**
 * @description Narrowing type guard for the `env` object the host app injects onto
 * `window` at runtime. Avoids an unchecked `as unknown as` cast: we only
 * conclude `env` is present once we've verified it is a non-null object.
 */
const hasWindowEnv = (value: unknown): value is { env: WindowEnv } => {
  return (
    typeof value === 'object' &&
    value !== null &&
    'env' in value &&
    typeof value.env === 'object' &&
    value.env !== null
  );
};

// `window.env` is injected at runtime by the host app and may not exist yet
// (e.g. during module evaluation before hydration), so guard the access and
// fall back to `process.env.APP_NAME` / an empty string rather than throwing.
const resolveAppName = (): string => {
  if (typeof window !== 'undefined' && hasWindowEnv(window)) {
    return window.env.APP_NAME ?? '';
  }

  if (typeof process !== 'undefined') {
    return process.env.APP_NAME ?? '';
  }

  return '';
};

const APP_NAME = resolveAppName();

// NOTE: We know this is setup but we don't need to import another package the env
export const AUTH_COOKIE_NAME = `${APP_NAME}_auth_token`;
