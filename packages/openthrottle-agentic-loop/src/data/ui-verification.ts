import { OT_LOOP_DIR_NAME } from '@openthrottle/openthrottle-agentic-ui-verify';

/** Constants for UI verification (docs/workflows/ot-loop-job.md § 14). */

/** @public */
export const UI_LINE_PREFIX = 'ui:';

/** @public */
export const UI_PORT_PLACEHOLDER = '{uiPort}';

/** @public */
export const UI_STORAGE_STATE_RELATIVE_PATH = `${OT_LOOP_DIR_NAME}/ui/storage-state.json`;

/** @public */
export const UI_EVIDENCE_RELATIVE_DIR = `${OT_LOOP_DIR_NAME}/evidence`;

/** @public */
export const UI_READY_POLL_INTERVAL_MS = 1_000;

/** @public */
export const UI_READY_TIMEOUT_MS = 180_000;

/** @public */
export const UI_SIGN_IN_TIMEOUT_MS = 30_000;

/**
 * @description The job-env variables the form sign-in reads: the read-only UI verification user
 * `scripts/bootstrap-default-user.ts` seeds (role `read-only`, so the server refuses every write
 * its session makes), never the admin login.
 * @public
 */
export const UI_CREDENTIAL_ENV_KEYS = {
  EMAIL: 'OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL',
  PASSWORD: 'OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD',
} as const;

export type UiCredentialEnvKeysKey = keyof typeof UI_CREDENTIAL_ENV_KEYS;
export type UiCredentialEnvKeysValue =
  (typeof UI_CREDENTIAL_ENV_KEYS)[UiCredentialEnvKeysKey];

/** @public */
export const UI_DEFAULT_EMAIL = 'ui-verify@openthrottle.ai';

/** @public */
export const UI_NO_CREDENTIALS_REASON = `no sign-in credentials in the job env: set ${UI_CREDENTIAL_ENV_KEYS.PASSWORD} and seed the user (docs/workflows/ot-loop-job.md § 14)`;

/** @description Recorded for a `ui:` task whose done result carries no `verification` (§ 14). */
export const UI_VERIFICATION_NO_REPORT_REASON = `worker reported no verification`;

/** @description Last line of the summary of a task whose `ui:` lines held; `{count}` is the line count. */
export const UI_SUMMARY_VERIFIED = `Browser-verified: {count} ui line(s)`;

/** @description Last line of the summary of a task that completed without a browser check. */
export const UI_SUMMARY_NOT_VERIFIED = `Not browser-verified: {reason}`;

/** @description BLOCKED summary after the last retry; `{attempts}` and `{reason}` are filled in. */
export const UI_BLOCKED_SUMMARY = `ui verification failed after {attempts} attempts: {reason}`;

/** @description Plan-output line for a passed check; `{count}` is the `ui:` line count. */
export const UI_NARRATION_PASSED = `ui verify: passed — {count} ui line(s)`;

/** @description Plan-output line for a failed check; `{attempt}` is the 1-based attempt, `{reason}` its first line. */
export const UI_NARRATION_FAILED = `ui verify: failed (attempt {attempt}) — {reason}`;

/** @description Plan-output line for a check that could not run; `{reason}` is why. */
export const UI_NARRATION_UNAVAILABLE = `ui verify: unavailable — {reason}`;

/** @description Suffix added to a narration line when the task's evidence dir holds a `report.json`. */
export const UI_NARRATION_REPORT_SUFFIX = `, {passed}/{total} paths, {errors} console errors`;

/** @description Heading of the PR body section (§ 14). */
export const UI_PR_HEADING = `## Browser verification`;

/** @description One line under the PR section heading: screenshots are not uploaded in v1. */
export const UI_PR_SCREENSHOTS_NOTE = `Screenshots are neither uploaded nor committed; they stay in the run's worktree under \`.ot-loop/evidence/\` until teardown.`;

/** @description Label of a task's status bullet in the PR section. */
export const UI_PR_STATUS_LABELS = {
  failed: 'failed (task blocked)',
  passed: 'passed',
  unavailable: 'unavailable (not browser-verified)',
} as const;

/** @description Label of the bullet that lists the task's `ui:` lines. */
export const UI_PR_LINES_LABEL = `- ui lines:`;

/** @description Label of the bullet that lists a task's screenshots; `{paths}` is the inline-code list. */
export const UI_PR_EVIDENCE_LABEL = `- evidence: {paths}`;

/** @description Label of the bullet that holds the reason of a task that is not passed. */
export const UI_PR_REASON_LABEL = `- reason: {reason}`;

/** @description Label of the per-path bullet; `{path}`, `{result}` and `{errors}` are filled in. */
export const UI_PR_PATH_LABEL = `- \`{path}\`: {result}, {errors} console errors`;

/** @description Heading of the closing list of tasks nobody verified in a browser. */
export const UI_PR_NOT_VERIFIED_HEADING = `Not browser-verified — click through these:`;
