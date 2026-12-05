/**
 * @description Env vars the OT Loop job sets on a worker (and the `ui:verify` CLI reads as the
 * fallback for its flags): the running server's origin, where evidence lands, and the signed-in
 * Playwright storage state. The single source for both sides of the worker-to-CLI contract.
 * @public
 */
export const UI_VERIFY_ENV_KEYS = {
  BASE_URL: 'OT_LOOP_UI_BASE_URL',
  EVIDENCE_DIR: 'OT_LOOP_UI_EVIDENCE_DIR',
  STORAGE_STATE: 'OT_LOOP_UI_STORAGE_STATE',
} as const;

/** @public */
export type UiVerifyEnvKeysKey = keyof typeof UI_VERIFY_ENV_KEYS;

/** @public */
export type UiVerifyEnvKeysValue =
  (typeof UI_VERIFY_ENV_KEYS)[UiVerifyEnvKeysKey];

/**
 * @description File the CLI writes into its evidence directory: the `UiVerifyReport` JSON.
 * @public
 */
export const UI_VERIFY_REPORT_FILE_NAME = 'report.json';

/**
 * @description The directory (relative to a worktree root) the OT Loop owns: the worker result file,
 * patches and `ui:verify` evidence all live under it.
 * @public
 */
export const OT_LOOP_DIR_NAME = '.ot-loop';

/**
 * @description Self-ignoring `.gitignore` body for `OT_LOOP_DIR_NAME`, so nothing in it can be staged.
 * @public
 */
export const OT_LOOP_GITIGNORE_CONTENT = '*\n';

/**
 * @description Prefix of every evidence path, relative to the worktree root.
 * @public
 */
export const UI_VERIFY_EVIDENCE_PREFIX = `${OT_LOOP_DIR_NAME}/evidence/`;
