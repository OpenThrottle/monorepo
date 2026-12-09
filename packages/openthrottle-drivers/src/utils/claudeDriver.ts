/**
 * @description Claude Code CLI driver: headless/print mode (`claude -p …`). Uses `--permission-mode acceptEdits` so common
 * file edits don't block; omits `--model` when unset or `auto` (Claude uses its own defaults).
 * Emits `--output-format stream-json --verbose` and supplies `parseOutput` so a subscription usage
 * limit is detectable (see `utils/claude-output.ts`).
 */

import type {
  DriverCapabilities,
  DriverModelListing,
  DriverRepoAgentConfig,
} from '../types/index.ts';
import {
  parseClaudeStreamJsonOutput,
  renderClaudeStreamJsonLine,
} from './claude-output.ts';
import { claudeEffortFlag } from './reasoning-effort.ts';
import { defineDriver } from './registry.ts';
import {
  escapeForShellDoubleQuoted,
  escapeShellArg,
  formatModelFlag,
} from './shell.ts';
import {
  appendPluginDirShellFlags,
  appendWorktreeShellFlags,
  OPENTHROTTLE_CLAUDE_PLUGIN_DIR_RELS,
} from './shell-flags.ts';
import type { DriverToolAccessValue } from './tool-access.ts';
import { DRIVER_TOOL_ACCESS } from './tool-access.ts';

const capabilities: DriverCapabilities = {
  allowedCommands: true,
  /** Reads the workspace's `.mcp.json` automatically in headless `-p` mode (verified 2.1.232). */
  attachesWorkspaceMcp: true,
  chatStreaming: true,
  /**
   * Verified live against Claude Code 2.1.325 (2026-11-22) in a fixture repo: `--setting-sources
   * user` stops the repo's `.claude/settings.json` (and `settings.local.json`) hooks, permissions and
   * enabled plugins from loading, and `--strict-mcp-config --mcp-config <json>` stops its `.mcp.json`
   * servers from spawning — while `--plugin-dir` hooks and the inline servers still load. See
   * {@link buildClaudeIsolationFlags}.
   */
  isolatesRepoAgentConfig: true,
  /**
   * No flag needed — verified against Claude Code 2.1.232. In headless `-p` mode the CLI loads the
   * workspace's project `.mcp.json` automatically and connects its servers with no approval step
   * and no per-path state written to `~/.claude.json`; `claude mcp list` in a first-seen worktree
   * reports the project-only servers as connected. `--permission-mode acceptEdits` (already emitted)
   * is likewise sufficient to CALL an MCP tool — tool permission is not a separate axis here.
   *
   * So unlike Cursor, Claude needs nothing for a TRUSTED checkout: `--mcp-config` /
   * `--strict-mcp-config` would suppress the project file it relies on, so a trusted run never emits
   * them. An UNTRUSTED checkout's run emits them on purpose, with OT's own servers inline — that is
   * the trust gate ({@link buildClaudeIsolationFlags}), not MCP attachment.
   */
  mcpAutoApprove: false,
  permissionMode: true,
  /**
   * Verified against Claude Code 2.1.232: `--plugin-dir <path>` loads a plugin (hooks + skills +
   * MCP) from an absolute directory outside the working tree, and its hooks fire in headless `-p`
   * mode ADDITIVELY alongside any hooks the target repo defines in its own `.claude/settings.json`
   * — the no-clobber guarantee is a property of the CLI's merge, not of anything we do. Note that
   * `--bare` would skip hooks and plugins outright; this driver must never emit it.
   */
  pluginDir: true,
  /**
   * `--allowedTools mcp__<server>` allows every tool of one MCP server (Claude Code permission
   * syntax), so a headless `-p` run may call exactly the resolved servers and no others. Emitted by
   * {@link buildClaudeAllowedToolsFlag}.
   */
  preApprovesMcp: true,
  /**
   * Verified against Claude Code 2.1.332: `--tools Read,Grep,Glob` leaves only those built-ins and
   * `--permission-prompts none` denies anything that would prompt. See {@link buildClaudeToolAccessFlags}.
   */
  readOnlyTools: true,
  reportsToolCalls: true,
  skipWorktreeSetup: false,
  supportsCustomBaseUrl: false,
  supportsModelFlag: true,
  worktree: true,
  worktreeBase: false,
};

/**
 * @description Flags that keep an untrusted checkout's own agent config from loading:
 * `--setting-sources user` skips the project and local settings files (their hooks, permissions
 * and enabled plugins), and `--strict-mcp-config --mcp-config <json>` makes the inline OT servers
 * the only MCP source, so the repo's `.mcp.json` never spawns. `--plugin-dir` is unaffected, so
 * OT's own hooks still load. Empty for a trusted (or unspecified) posture, which keeps a trusted
 * run's command byte-identical to the one before the trust gate.
 */
const buildClaudeIsolationFlags = (
  posture: DriverRepoAgentConfig | undefined,
): string => {
  if (posture?.kind !== 'isolated') {
    return '';
  }

  const mcpConfig = JSON.stringify({ mcpServers: posture.mcpServers });

  return ` --setting-sources user --strict-mcp-config --mcp-config ${escapeShellArg(mcpConfig)}`;
};

/**
 * @description `--allowedTools` with one quoted `Bash(<pattern>)` per allowed command and one
 * `mcp__<server>` per resolved MCP server (Claude Code's syntax for every tool of one server), so a
 * headless run may use exactly those and nothing wider without a prompt. Empty when both lists are
 * empty or omitted, which keeps every existing command byte-identical. The flag is variadic, so it is
 * only ever followed by another `--` flag or the end of the command.
 */
const buildClaudeAllowedToolsFlag = (
  allowedCommands: readonly string[] | undefined,
  mcpServerNames: readonly string[],
): string => {
  const bashTools = (allowedCommands ?? []).map((pattern) => {
    return escapeShellArg(`Bash(${pattern})`);
  });
  const mcpTools = mcpServerNames.map((name) => {
    return escapeShellArg(`mcp__${name}`);
  });
  const tools = [...bashTools, ...mcpTools];

  if (tools.length === 0) {
    return '';
  }

  return ` --allowedTools ${tools.join(' ')}`;
};

/**
 * @description The built-in tools a read-only run keeps: reading, searching and listing files.
 */
const CLAUDE_READ_ONLY_TOOLS = 'Read,Grep,Glob';

/**
 * @description The permission flag and the trailing tools flag for a tool-access posture. The
 * default keeps `--permission-mode acceptEdits` and adds nothing, so every existing command stays
 * byte-identical. Read-only swaps it for `--permission-prompts none` (verified against Claude Code
 * 2.1.332: with nobody to answer, anything that would prompt is denied) and appends
 * `--tools Read,Grep,Glob`, which removes every other built-in tool, Bash, Edit and WebFetch
 * included. `--tools` is variadic, so it goes last, where only another `--` flag can follow it.
 */
const buildClaudeToolAccessFlags = (
  toolAccess: DriverToolAccessValue | undefined,
): { readonly permissionFlag: string; readonly toolsFlag: string } => {
  if (toolAccess === DRIVER_TOOL_ACCESS.readOnly) {
    return {
      permissionFlag: '--permission-prompts none',
      toolsFlag: ` --tools ${CLAUDE_READ_ONLY_TOOLS}`,
    };
  }

  return { permissionFlag: '--permission-mode acceptEdits', toolsFlag: '' };
};

/** @description `--verbose` is required by the CLI for `stream-json` under `--print`. */
const STREAM_JSON_FLAGS = '--output-format stream-json --verbose';

/**
 * @description Claude Code has no machine-listable models command (verified against 2.1.220: `--model` takes an
 * alias like `opus`/`sonnet` or a full name, and there is no `claude models` subcommand). Surface a
 * static list of the stable CLI aliases so the picker has options.
 */
const discoverModels: DriverModelListing = {
  mode: 'static',
  models: ['opus', 'sonnet', 'haiku', 'fable'],
};

/**
 * @description Claude Code driver (`claude`, label `claude-code`).
 * @public
 */
export const claudeDriver = defineDriver({
  binEnv: 'OPENTHROTTLE_CLAUDE_BIN',
  binary: 'claude',
  buildShellCommand: (config) => {
    const modelFlag = formatModelFlag(config.model);

    const effort = claudeEffortFlag(config.effort);
    const effortFlag = effort !== undefined ? ` --effort ${effort}` : '';

    const safePrompt = escapeForShellDoubleQuoted(config.prompt);
    // `--output-format stream-json --verbose` sits right after the prompt (before `--model`): text
    // mode hides the `rate_limit_event` / 429 `result` that signal a usage limit. `parseOutput`
    // below recovers the text-mode stdout from the terminal `result` event, so callers are unchanged.
    const allowedToolsFlag = buildClaudeAllowedToolsFlag(
      config.allowedCommands,
      config.repoAgentConfig?.mcpServerNames ?? [],
    );
    const { permissionFlag, toolsFlag } = buildClaudeToolAccessFlags(
      config.toolAccess,
    );
    const base = `${escapeShellArg(config.bin ?? 'claude')} -p ${permissionFlag} "${safePrompt}" ${STREAM_JSON_FLAGS}${modelFlag}${effortFlag}${allowedToolsFlag}${toolsFlag}`;

    // `--effort` follows `--model`. `--plugin-dir` sits after them and before the worktree flags, matching where cursor
    // threads its MCP flags — the position is asserted in the parity tests, not incidental.
    const withPlugins = appendPluginDirShellFlags(
      base,
      capabilities,
      config.pluginDirs,
    );
    // The isolation flags follow `--plugin-dir` and precede the worktree flags.
    const isolated = `${withPlugins}${buildClaudeIsolationFlags(config.repoAgentConfig)}`;

    return appendWorktreeShellFlags(isolated, capabilities, config.worktree);
  },
  capabilities,
  discoverModels,
  // An API-key login and an operator-isolated config dir; a subscription login is found through `HOME` + `USER` (Keychain).
  hostEnv: {
    keys: ['ANTHROPIC_API_KEY', 'CLAUDE_CONFIG_DIR'],
    prefixes: [],
  },
  id: 'claude',
  install: {
    installerShell: 'bash',
    method: 'curl-shell',
    url: 'https://claude.ai/install.sh',
  },
  label: 'claude-code',
  parseOutput: parseClaudeStreamJsonOutput,
  pluginDirRels: OPENTHROTTLE_CLAUDE_PLUGIN_DIR_RELS,
  renderOutputLine: renderClaudeStreamJsonLine,
  update: { argv: ['update'], method: 'command' },
  versionArgs: ['--version'],
});
