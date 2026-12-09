/**
 * @description Tool-access vocabulary for one headless invocation. `default` is what every run has
 * always had: the CLI's own tool set under its usual unattended approval flag (Claude:
 * `--permission-mode acceptEdits`). `read-only` keeps only the file-reading tools and makes nobody
 * available to approve anything else, so every write, shell, network or MCP call is DENIED rather
 * than approved — the posture an agentic PR check runs under (docs/openthrottle/agentic-pr-checks.md
 * § Headless tool policy).
 */

import type { AgentDriver, DriverInvocationConfig } from '../types/index.ts';

/**
 * @description The tool-access postures an invocation can request.
 * @public
 */
export const DRIVER_TOOL_ACCESS = {
  default: 'default',
  readOnly: 'read-only',
} as const;

export type DriverToolAccessKey = keyof typeof DRIVER_TOOL_ACCESS;
/**
 * @description One of the {@link DRIVER_TOOL_ACCESS} values.
 * @public
 */
export type DriverToolAccessValue =
  (typeof DRIVER_TOOL_ACCESS)[DriverToolAccessKey];

/**
 * @description Whether a driver may run an invocation's tool-access posture.
 * @public
 */
export type ToolAccessCheck =
  { readonly ok: false; readonly reason: string } | { readonly ok: true };

/**
 * @description Checks an invocation's tool access before anything spawns. A `read-only` run on a
 * driver without {@link DriverCapabilities.readOnlyTools} is refused, never run with the CLI's
 * normal tools, and a command allowlist is refused alongside it because it would widen the posture.
 * @public
 */
export const checkToolAccess = (
  driver: AgentDriver,
  config: Pick<DriverInvocationConfig, 'allowedCommands' | 'toolAccess'>,
): ToolAccessCheck => {
  if (config.toolAccess !== DRIVER_TOOL_ACCESS.readOnly) {
    return { ok: true };
  }

  if (!driver.capabilities.readOnlyTools) {
    return {
      ok: false,
      reason: `${driver.label} cannot run with read-only tools: its CLI has no way to drop the tools that would need approval. Run it with claude.`,
    };
  }

  if ((config.allowedCommands ?? []).length > 0) {
    return {
      ok: false,
      reason: `a read-only run cannot pre-approve shell commands`,
    };
  }

  return { ok: true };
};
