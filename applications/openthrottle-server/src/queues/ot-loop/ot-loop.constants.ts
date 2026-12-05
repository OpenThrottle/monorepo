import { UI_CREDENTIAL_ENV_KEYS } from '@openthrottle/openthrottle-agentic-loop';

/**
 * Constants for the OT Loop runner (docs/workflows/ot-loop-job.md). It runs on the `Plans` queue under
 * the `'Plan Run'` job name; nothing here names a queue or a job.
 */

/** @description DI token for the worker-scoped GraphQL executor the OT Loop service calls. */
export const OT_LOOP_EXECUTE_GRAPHQL = Symbol('OT_LOOP_EXECUTE_GRAPHQL');

/** @description Header carrying the processor's run work-session id on status-mutating calls. */
export const OT_LOOP_SESSION_HEADER = 'X-OT-Session-Id';

/** @description `tool_name` recorded on each per-task work session. */
export const OT_LOOP_TOOL_NAME = 'ot-loop';

/** @description Prefix on every narration line the job writes to plan output. */
export const OT_LOOP_NARRATION_PREFIX = '[ot-loop]';

/** @description The variable the OT MCP launcher (`scripts/run-openthrottle-mcp.sh`) reads its token from. */
export const OT_LOOP_WORKER_TOKEN_ENV_KEY = 'OPENTHROTTLE_MCP_AUTH_TOKEN';

/**
 * @description Placeholder token for a run with no read-only credential to give (no actor user).
 * It is NOT a blank: the launcher treats an empty `OPENTHROTTLE_MCP_AUTH_TOKEN` as missing and
 * self-loads the full-access token from the worktree or root `.env`, so a blank would leak it. A
 * non-empty value is used as given, fails auth on every call and stops the launcher's preflight.
 */
export const OT_LOOP_WORKER_NO_CREDENTIAL_TOKEN = 'ot-loop-no-ot-credential';

/**
 * @description Other environment variables OT credentials travel in (§ 2, prevention). The worker's
 * env sets each to an empty string. The drivers engine no longer passes the parent env through, but
 * an install's `OPENTHROTTLE_AGENT_ENV_PASSTHROUGH` could still name one, and the run's explicit
 * env wins over it, so the blank holds whatever the operator configures. The MCP token variable is
 * not here: it carries the run's read-only token instead ({@link OT_LOOP_WORKER_TOKEN_ENV_KEY}).
 * `OT_MCP_AUTH_TOKEN_ENV_FILE` is blanked too because the MCP re-reads its token from that file
 * mid-session.
 */
export const OT_LOOP_WORKER_BLANKED_ENV_KEYS = [
  // The UI sign-in credentials (§ 14): only the job signs in, as the read-only UI user; the
  // worker gets a storageState. The admin login is blanked too: the worker needs neither.
  ...Object.values(UI_CREDENTIAL_ENV_KEYS),
  'OPENTHROTTLE_BOOTSTRAP_USER_EMAIL',
  'OPENTHROTTLE_BOOTSTRAP_USER_PASSWORD',
  'OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN',
  'OPENTHROTTLE_WORKFLOWS_AUTH_TOKEN',
  'OT_MCP_AUTH_TOKEN_ENV_FILE',
] as const;

/** @description Headline written on a task the final validation creates when it is red (§ 6). */
export const OT_LOOP_FINAL_VALIDATION_TASK_TITLE = 'Final validation failed';

/** @description Category of the BLOCKED task a red final validation creates. */
export const OT_LOOP_FINAL_VALIDATION_TASK_CATEGORY = 'test';

/** @description Base branch finalize squashes onto when the run names none. */
export const OT_LOOP_DEFAULT_BASE_BRANCH = 'main';
