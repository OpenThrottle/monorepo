import type { ThemeMode } from '@openthrottle/react-router-utils';
import { APP_NAME } from '@openthrottle/react-router-utils';

/** @description localStorage key for persisted appearance preferences. */
export const CONFIG_STORAGE_KEY = `${APP_NAME}:settings:appearance`;

/**
 * @description Motion preference. `'system'` defers to `prefers-reduced-motion`; `'always'`
 * suppresses decorative animation regardless of the OS setting.
 */
export const REDUCED_MOTION_MODES = {
  always: 'always',
  system: 'system',
} as const;

export type ReducedMotionModesKey = keyof typeof REDUCED_MOTION_MODES;
export type ReducedMotionModesValue =
  (typeof REDUCED_MOTION_MODES)[ReducedMotionModesKey];

export interface ConfigObject {
  brand: string | undefined;
  reducedMotion: ReducedMotionModesValue;
  theme: ThemeMode;
  /** Selected palette id (`<html data-theme>`); undefined = base theme.css palette. */
  themeId: string | undefined;
}

/**
 * @description Default = `system` (product-confirmed): the app follows the OS color scheme
 * out of the box. Existing users keep their persisted value via
 * `normalizeAppearanceConfig` in `~/global/utils/appearance-config`.
 */
export const DEFAULT_APPEARANCE_CONFIG: ConfigObject = {
  brand: undefined,
  reducedMotion: REDUCED_MOTION_MODES.system,
  theme: 'system',
  themeId: undefined,
};
