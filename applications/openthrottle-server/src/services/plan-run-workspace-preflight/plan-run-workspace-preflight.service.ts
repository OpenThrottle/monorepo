/**
 * @description Preflights the directory a programmatic plan run is about to execute in, so a run
 * that cannot reach its MCP servers says so instead of reporting a false success.
 *
 * Worktree-by-default (this plan) multiplies how often a run starts in a path the agent CLI has
 * never seen, and the two historical failure modes are both silent:
 *
 * - a missing or stale `.env` shows up as an interactive **password prompt**, not an error;
 * - a workspace MCP entry launched by a RELATIVE command (`bash ./scripts/run-*.sh`) is *discovered*
 *   by the CLI walking up to the workspace root but *spawned* with the process cwd, so it fails to
 *   connect from anywhere but the repo root (the residual half of the run-479b58d1 bug).
 *
 * The diagnostic split matters: a run whose tool catalog is missing the OT tools while other servers
 * attach is an approval/cwd problem, never an auth problem.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

import { Injectable } from '@nestjs/common';
import { LoggerService } from '@openthrottle/nestjs-modules';
import { toErrorMessage } from '@openthrottle/nodejs-utils';
import type { WorkflowConfigRunner } from '@openthrottle/openthrottle-agentic-utils';

import type { PlanRunWorkspacePreflightParams } from './plan-run-workspace-preflight.types.ts';
import { findWorktreeProvisioner } from './plan-run-workspace-preflight.utils.ts';

/**
 * @description Workspace MCP config each driver reads, relative to the run directory. Only the two drivers a
 * queued run can use are listed: cursor parses `.cursor/mcp.json` (and needs `--approve-mcps`, which
 * the driver emits via its `mcpAutoApprove` capability), claude attaches `.mcp.json` on its own. The
 * remaining CLIs read user-scope config the checkout cannot influence, so there is nothing here to
 * check for them.
 */
const MCP_CONFIG_BY_DRIVER: Partial<Record<WorkflowConfigRunner, string>> = {
  claude: '.mcp.json',
  cursor: '.cursor/mcp.json',
};

/** @description The MCP server whose absence makes a plan run pointless: it is how the agent reads/writes OT. */
const REQUIRED_MCP_SERVER = 'openthrottle-mcp';

@Injectable()
export class PlanRunWorkspacePreflightService {
  private readonly name = 'plan-run-workspace-preflight';

  constructor(private readonly logger: LoggerService) {
    this.logger.debug(`🧩 ${this.name} 🧩`);
  }

  /**
   * @description Returns one human-readable warning per problem found, empty when the directory
   * looks usable. Never throws: a preflight that cannot read the workspace must not fail the run.
   */
  check(params: PlanRunWorkspacePreflightParams): readonly string[] {
    const { driver, workingDirectory } = params;

    if (!isAbsolute(workingDirectory) || !existsSync(workingDirectory)) {
      return [
        `Run directory ${workingDirectory} does not exist; the agent cannot reach any workspace MCP server from it.`,
      ];
    }

    return [
      ...this.checkProvisioning(workingDirectory),
      ...this.checkMcpConfig(driver, workingDirectory),
    ];
  }

  /**
   * @description A repo with no worktree provisioner gets a worktree with nothing installed — valid,
   * but worth one line naming the hook that would fix it. Only a repo that HAS a provisioner is
   * expected to leave a `.env` behind, so the `.env` check is gated on one: a foreign repo with no
   * provisioner must not be told about OpenThrottle's own `.env` conventions.
   */
  private checkProvisioning(workingDirectory: string): readonly string[] {
    if (findWorktreeProvisioner(workingDirectory, process.env) === null) {
      return [
        `${workingDirectory} has no worktree provisioner, so the worktree was created but nothing (dependencies, env files) was installed into it. To provision plan-run worktrees for this repo, add an executable .worktree/provision.sh — see skills/ot-worktree/references/contract.md.`,
      ];
    }

    return this.checkEnvFile(workingDirectory);
  }

  /**
   * @description A fresh worktree without a provisioned `.env` is the "password prompt instead of an
   * error" trap — the repo's provisioner writes one, a bare `git worktree add` does not.
   */
  private checkEnvFile(workingDirectory: string): readonly string[] {
    const envPath = join(workingDirectory, '.env');

    if (!existsSync(envPath)) {
      return [
        `No .env in ${workingDirectory}. The repo has a worktree provisioner, but this worktree was not provisioned by it (it was not created through the ot-worktree create action); expect credential prompts rather than a clean failure.`,
      ];
    }

    try {
      if (statSync(envPath).size === 0) {
        return [
          `.env in ${workingDirectory} is empty; the run has no credentials.`,
        ];
      }
    } catch {
      return [`.env in ${workingDirectory} could not be read.`];
    }

    return [];
  }

  /**
   * @description Checks the driver's workspace MCP config exists, names `openthrottle-mcp`, and
   * that every relatively-launched server's launcher actually resolves from THIS directory.
   */
  private checkMcpConfig(
    driver: WorkflowConfigRunner,
    workingDirectory: string,
  ): readonly string[] {
    const relativeConfigPath = MCP_CONFIG_BY_DRIVER[driver];
    if (relativeConfigPath === undefined) {
      // Nothing in the checkout affects this CLI's MCP catalog; silence beats a warning it cannot act on.
      return [];
    }

    const configPath = join(workingDirectory, relativeConfigPath);

    if (!existsSync(configPath)) {
      return [
        `No ${relativeConfigPath} in ${workingDirectory}; the ${driver} agent will run with no workspace MCP servers, so ${REQUIRED_MCP_SERVER} tools will be missing.`,
      ];
    }

    let servers: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(readFileSync(configPath, 'utf8'));
      servers = readMcpServers(parsed);
    } catch (error) {
      return [
        `${relativeConfigPath} in ${workingDirectory} is not readable JSON (${toErrorMessage(
          error,
        )}); MCP servers will not attach.`,
      ];
    }

    const warnings: string[] = [];

    if (!(REQUIRED_MCP_SERVER in servers)) {
      warnings.push(
        `${relativeConfigPath} in ${workingDirectory} does not define ${REQUIRED_MCP_SERVER}; the run cannot read or update its plan.`,
      );
    }

    for (const [serverName, definition] of Object.entries(servers)) {
      const launcher = resolveRelativeLauncher(definition);
      if (launcher === null) continue;

      if (!existsSync(join(workingDirectory, launcher))) {
        warnings.push(
          `MCP server "${serverName}" launches ${launcher}, which does not exist under ${workingDirectory}. The CLI discovers the config by walking up but SPAWNS with this cwd, so the server will report a connection failure — an approval/cwd problem, not an auth problem.`,
        );
      }
    }

    return warnings;
  }
}

/**
 * @description The relative launcher path an MCP server definition runs (`./scripts/run-x.sh`), or
 * null when it launches something absolute or off PATH that this check cannot verify.
 */
const readMcpServers = (parsed: unknown): Record<string, unknown> => {
  if (typeof parsed !== 'object' || parsed === null) return {};
  if (!('mcpServers' in parsed)) return {};
  const candidate = parsed.mcpServers;
  if (typeof candidate !== 'object' || candidate === null) return {};
  return { ...candidate };
};

const resolveRelativeLauncher = (definition: unknown): string | null => {
  if (typeof definition !== 'object' || definition === null) return null;
  if (!('args' in definition)) return null;

  const { args } = definition;
  if (!Array.isArray(args)) return null;

  const relative = args.find(
    (arg): arg is string => typeof arg === 'string' && arg.startsWith('./'),
  );

  return relative ?? null;
};
