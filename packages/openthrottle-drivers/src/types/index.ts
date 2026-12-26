/**
 * @description Common typings for the OpenThrottle agent-CLI driver contract. Every agent CLI
 * (Claude Code, Codex, Cursor, Grok, OpenCode, Antigravity) is described by an {@link AgentDriver} and invoked
 * with a {@link DriverInvocationConfig}. Decoupled from workflow types on purpose so this
 * package stays a leaf dependency.
 */

import type { AgentAccountError } from '../utils/account-error.ts';
import type { DriverHostEnv } from '../utils/child-env.ts';
import type { UsageLimit } from '../utils/claude-output.ts';
import type { DriverOutputFormatsValue } from '../utils/output-format.ts';
import type { DriverReasoningEffortsValue } from '../utils/reasoning-effort.ts';
import type { DriverToolAccessValue } from '../utils/tool-access.ts';

/**
 * @description One chunk of subprocess output when a driver is run through the async engine.
 * @public
 */
export interface DriverChunk {
  readonly data: string;
  readonly stream: 'stderr' | 'stdout';
}

/**
 * @description Optional worktree flags for a single driver invocation. Only drivers whose
 * {@link DriverCapabilities} advertise the corresponding flag act on these; the rest ignore them.
 * `worktree: ''` requests the flag with no name (`-w` / `--worktree` as a bare flag).
 * @public
 */
export interface DriverWorktreeOptions {
  /** Cursor-only: `--skip-worktree-setup`. */
  readonly skipWorktreeSetup?: boolean;
  /** Worktree name; `''` (see {@link WORKTREE_FLAG_ONLY}) passes the flag with no name. */
  readonly worktree?: string;
  /** Cursor-only: branch/ref for `--worktree-base`. */
  readonly worktreeBase?: string;
}

/**
 * @description Points a driver at a discovered local OpenAI-compatible model-server endpoint (from
 * `discoverLocalModels`) instead of the driver's own cloud provider. Only drivers whose
 * {@link DriverCapabilities} advertise `supportsCustomBaseUrl` act on this; the rest ignore it.
 * The mechanism differs per driver (env prefix, CLI flag, or config file — see each driver module),
 * but the discovered `baseUrl`/`provider` are the shared inputs. `configFilePath` is materialized by
 * the (impure) consumer for drivers that require a provider-config file (opencode); the leaf-package
 * command builders stay pure and only reference the path.
 * @public
 */
export interface DriverEndpointConfig {
  /**
   * API key sent to the endpoint. Most local servers ignore it, but CLIs/SDKs often require *some*
   * value; drivers default to a placeholder when omitted.
   */
  readonly apiKey?: string;
  /** OpenAI-compatible `/v1` base URL, e.g. `http://localhost:11434/v1`. Passed verbatim. */
  readonly baseUrl: string;
  /** Path to a caller-materialized provider-config file (opencode-only); ignored by other drivers. */
  readonly configFilePath?: string;
  /** Discovery provider fingerprint, or `null` when the server could not be fingerprinted. */
  readonly provider?: 'lmstudio' | 'ollama' | null;
}

/**
 * @description An MCP server definition in the canonical `.mcp.json` shape (`command`/`args`/`env`,
 * or `type`/`url`), keyed by server name in {@link DriverRepoAgentConfigIsolated.mcpServers}.
 * @public
 */
export type DriverMcpServerDefinition = Readonly<Record<string, unknown>>;

/**
 * @description Load the checkout's agent config as the CLI would by default.
 * @public
 */
export interface DriverRepoAgentConfigTrusted {
  readonly kind: 'trusted';
  /**
   * Names of the MCP servers this run's worker may call without a prompt, resolved by the job
   * (docs/workflows/ot-loop-job.md § 14). Pre-approved by drivers with
   * {@link DriverCapabilities.preApprovesMcp}; empty means none.
   */
  readonly mcpServerNames: readonly string[];
}

/**
 * @description Suppress the checkout's agent config; only `mcpServers` (OT-supplied, possibly
 * empty) and the run's plugin directories load.
 * @public
 */
export interface DriverRepoAgentConfigIsolated {
  readonly kind: 'isolated';
  /**
   * Names of the MCP servers this run's worker may call without a prompt. An isolated run never
   * gets repo-defined servers, so these are user-level or OT-supplied ones only.
   */
  readonly mcpServerNames: readonly string[];
  readonly mcpServers: Readonly<Record<string, DriverMcpServerDefinition>>;
}

/** @public */
export type DriverRepoAgentConfig =
  DriverRepoAgentConfigIsolated | DriverRepoAgentConfigTrusted;

/**
 * @description Per-invocation inputs shared by every driver. Carries no plan-run-specific coupling.
 * @public
 */
export interface DriverInvocationConfig {
  /**
   * Shell command patterns the run may execute without a prompt, in Claude Code's `Bash(<pattern>)`
   * syntax minus the wrapper (e.g. `pnpm run social:x-post *`). Honored only by drivers with
   * {@link DriverCapabilities.allowedCommands}; empty or omitted adds nothing.
   */
  readonly allowedCommands?: readonly string[];
  /**
   * Executable the command invokes. Omitted ⇒ the driver's bare {@link AgentDriver.binary}. The
   * engine fills it from {@link AgentDriver.binEnv} (via `resolveDriverBinary`) before building the
   * command, so callers never set it themselves; builders shell-escape it.
   */
  readonly bin?: string;
  /** Process cwd for the subprocess; inherits `process.cwd()` when omitted. */
  readonly cwd?: string;
  /**
   * Reasoning effort for the run. Mapped per CLI by the shared helpers in `utils/reasoning-effort.ts`
   * (claude `--effort`, codex `-c model_reasoning_effort=`, grok `--reasoning-effort`, opencode
   * `--variant`), clamping to what that CLI accepts. Omitted ⇒ no flag. CLIs with no reasoning knob
   * (cursor, antigravity) ignore it silently.
   */
  readonly effort?: DriverReasoningEffortsValue;
  /**
   * Optional local model-server endpoint to target; honored only by drivers advertising
   * `supportsCustomBaseUrl` (see {@link DriverEndpointConfig}). Others ignore it.
   */
  readonly endpoint?: DriverEndpointConfig;
  /**
   * The run's explicit variables for the subprocess (run identity, MCP env, `OT_PR_DRAFT_DIR`, …),
   * layered over the allowlisted host env. The child never inherits `process.env` wholesale:
   * omitted ⇒ it gets the allowlist alone (see `buildAllowlistedChildEnv`).
   */
  readonly env?: Readonly<Record<string, string>>;
  /** Iteration number (used only for log attribution). */
  readonly iteration: number;
  /** Model preset; drivers that advertise `supportsModelFlag` emit `--model` (Claude omits `auto`). */
  readonly model?: string;
  /** Per-chunk stdout/stderr callback (async path only). */
  readonly onChunk?: (chunk: DriverChunk) => void;
  /**
   * Requested stdout format. Omitted ⇒ the driver's historical format: structured for claude (whose
   * `parseOutput` already recovers the text), plain text for every other CLI. `structured` is only
   * safe through `withStructuredOutput` in `@openthrottle/openthrottle-agentic-utils`, which installs
   * the matching parser and line renderer. Claude ignores it.
   */
  readonly outputFormat?: DriverOutputFormatsValue;
  /**
   * Out-of-repo plugin directories to load for this invocation; honored only by drivers advertising
   * `pluginDir`. Already fully resolved by the caller — existence-checked, container-path-mapped,
   * and gated by the operator's kill switch — because this package never touches the filesystem.
   * Omitted or empty means no flag, so a failed resolution degrades to a normal run.
   */
  readonly pluginDirs?: readonly string[];
  /** Full prompt passed to the CLI's print/headless mode. */
  readonly prompt: string;
  /**
   * Whether the checkout's own agent config may load. Omitted ⇒ trusted (the historical behaviour:
   * the CLI loads whatever the workspace defines). Isolated ⇒ only OT-supplied MCP servers and
   * plugin hooks load; a driver without {@link DriverCapabilities.isolatesRepoAgentConfig} is
   * refused by the engine instead of spawned.
   */
  readonly repoAgentConfig?: DriverRepoAgentConfig;
  /** AbortSignal to cancel the invocation (async path only). */
  readonly signal?: AbortSignal;
  /** Per-invocation timeout in ms (async path only); on expiry the child is SIGTERM→SIGKILL'd. */
  readonly timeoutMs?: number;
  /**
   * Which tools the run gets. Omitted ⇒ `default` (the CLI's own set under its unattended approval
   * flag). `read-only` keeps only the file-reading tools and denies everything else; a driver without
   * {@link DriverCapabilities.readOnlyTools} is refused by the engine instead of spawned.
   */
  readonly toolAccess?: DriverToolAccessValue;
  /** Optional worktree flags; honored per {@link DriverCapabilities}. */
  readonly worktree?: DriverWorktreeOptions;
}

/**
 * @description Feature flags a driver advertises so callers can feature-detect instead of
 * special-casing per id. Kept as a plain readonly interface (no enums).
 * @public
 */
export interface DriverCapabilities {
  /**
   * Can pre-approve shell commands for a headless run from
   * {@link DriverInvocationConfig.allowedCommands} (Claude: `--allowedTools "Bash(<pattern>)"`), so
   * an unattended run may execute exactly those commands and no others without a permission prompt.
   * `false` means the CLI has no per-invocation command allowlist; a non-empty list is refused for it
   * rather than dropped, because a dropped list makes the run fail quietly at its first command.
   */
  readonly allowedCommands: boolean;
  /**
   * The CLI resolves the WORKSPACE's committed MCP config (`.mcp.json`, `.cursor/mcp.json`,
   * `opencode.json`), so a run in an OpenThrottle checkout can reach `openthrottle-mcp`.
   *
   * Deliberately distinct from {@link DriverCapabilities.mcpAutoApprove}, which only says whether
   * this driver EMITS flags. The two are independent, and conflating them warns on the wrong
   * drivers: claude, grok, and opencode emit nothing yet attach fine, while codex and antigravity also
   * emit nothing and cannot attach at all. Consumers deciding whether an MCP-dependent prompt is viable
   * must read THIS flag.
   *
   * `false` does not mean the CLI lacks MCP support — codex and antigravity both have it, but resolve
   * servers from their own config scope rather than from the repo's committed files. For those, reachability is a
   * property of the HOST, so OT cannot verify it from the workspace; surface that as "cannot be
   * verified", never as a flat claim that the server is missing.
   */
  readonly attachesWorkspaceMcp: boolean;
  /**
   * Has a wired streaming chat backend (a `ConversationBackend` adapter), so it can be offered as a
   * chat composer backend. `false` for plan-run-only drivers whose headless command works but that
   * have no streaming adapter yet. The plan-run/driver path uses every driver regardless; only this
   * gates the chat composer. Must stay in lockstep with the adapter registry
   * (`CONVERSATION_CLI_BACKENDS` in `@openthrottle/openthrottle-agentic-utils`) — a guard test
   * asserts the two agree.
   */
  readonly chatStreaming: boolean;
  /**
   * Can honour {@link DriverRepoAgentConfigIsolated}: spawn the CLI so the checkout's own agent
   * config (repo hooks, repo MCP servers, repo settings) does not load, while OT-supplied MCP
   * servers and `--plugin-dir` hooks still do. An untrusted checkout's run on a driver without it is
   * refused by the engine ({@link DriverInvocationConfig.repoAgentConfig}) rather than run with the
   * repo's config — the trust gate fails closed. Each driver module records the CLI version this was
   * verified against, or why its CLI has no equivalent (docs/monorepo/agent-config-trust.md).
   */
  readonly isolatesRepoAgentConfig: boolean;
  /**
   * The CLI needs explicit flags to attach the workspace's configured MCP servers in headless
   * mode, and this driver emits them (Cursor: `--approve-mcps --trust`). `false` means the driver
   * emits no MCP flags — either because the CLI attaches MCP automatically in headless mode, or
   * because it has no MCP support at all. Which case applies, and the CLI version it was verified
   * against, is recorded in each driver module's JSDoc.
   *
   * Gates {@link appendMcpShellFlags}. Deliberately NOT caller-settable: the only consumers of
   * `buildShellCommand` are unattended surfaces (scheduled jobs, plan runs) where auto-approving a
   * known checkout's servers is the intent. The chat composer builds its own argv and has a
   * separate, narrower MCP posture — it is unaffected by this capability.
   */
  readonly mcpAutoApprove: boolean;
  /** Emits a permission-mode flag (Claude: `--permission-mode acceptEdits`). */
  readonly permissionMode: boolean;
  /**
   * Can be pointed at an out-of-repo plugin directory via
   * {@link DriverInvocationConfig.pluginDirs} (Claude: repeatable `--plugin-dir <path>`). This is
   * what lets an orchestrated run in a foreign checkout carry OT's hooks without writing anything
   * into that checkout — the asymmetry with skills, which no CLI can load from outside the working
   * tree. `false` for CLIs with no out-of-repo plugin surface; see the capability matrix in
   * `docs/monorepo/child-repo-hook-overlay.md`.
   *
   * Gates {@link appendPluginDirShellFlags}.
   */
  readonly pluginDir: boolean;
  /**
   * The driver's headless mode lets the run CALL the MCP servers named in
   * {@link DriverRepoAgentConfig.mcpServerNames} without a prompt (Claude: `--allowedTools
   * mcp__<server>`; Cursor: `--approve-mcps`; others: their blanket non-interactive approval flag).
   * `false` means a headless MCP call has nobody to approve it and is denied, so the run is
   * shell-only and the job narrates that once. Distinct from {@link DriverCapabilities.mcpAutoApprove}
   * (which only says whether MCP-attachment flags are emitted) and from
   * {@link DriverCapabilities.attachesWorkspaceMcp}. Each driver module records the evidence.
   */
  readonly preApprovesMcp: boolean;
  /**
   * Can honour {@link DriverInvocationConfig.toolAccess} `read-only`: spawn the CLI with only its
   * file-reading tools and nobody to approve anything else, so a write, shell, network or MCP call is
   * denied rather than approved. A read-only run on a driver without it is refused by the engine.
   * Each driver module records the CLI version this was verified against.
   */
  readonly readOnlyTools: boolean;
  /**
   * In structured output mode, the CLI's stream carries discrete tool-call events, so a run
   * transcript can record what the agent did and not only what it said. A driver whose stream
   * carries none has its transcripts marked incomplete rather than stored with an empty tool-call
   * list. Every driver reports them today (grok since 1.x).
   */
  readonly reportsToolCalls: boolean;
  /** Emits `--skip-worktree-setup` (Cursor-only today). */
  readonly skipWorktreeSetup: boolean;
  /**
   * Can be pointed at a custom OpenAI-compatible base URL (a discovered local endpoint) via
   * {@link DriverInvocationConfig.endpoint}. `false` for drivers that only speak their own cloud
   * provider's wire protocol (Claude → Anthropic Messages API; Cursor → its proprietary backend).
   */
  readonly supportsCustomBaseUrl: boolean;
  /** Emits a `--model` flag. */
  readonly supportsModelFlag: boolean;
  /** Emits a `-w` / `--worktree` flag. */
  readonly worktree: boolean;
  /** Emits `--worktree-base` (Cursor-only today). */
  readonly worktreeBase: boolean;
}

/**
 * @description How a driver's CLI enumerates the models it can run. `mode: 'command'` spawns the
 * binary with `argv` and maps stdout to model ids via the pure `parse` function (tolerant — returns
 * `[]` on unrecognized output); `mode: 'static'` carries a known list with no spawn. Kept dep-free
 * so `openthrottle-drivers` stays a leaf package; the spawning side-effect lives in the discovery
 * consumer (agentic-utils), which only calls `argv`/`parse`.
 * @public
 */
export type DriverModelListing =
  | {
      readonly argv: readonly string[];
      readonly mode: 'command';
      readonly parse: (stdout: string) => readonly string[];
    }
  | { readonly mode: 'static'; readonly models: readonly string[] };

/**
 * @description How a driver's CLI is installed on the host. `method: 'curl-shell'` fetches `url` and
 * pipes it to `installerShell` (`curl -fsSL <url> | <installerShell>`) — the vendor's official
 * installer; `method: 'npm'` installs `packageName` globally
 * (`npm install --global <packageName>`) for CLIs that ship no official curl-shell installer
 * (no CLI uses it today). Kept as a pure
 * descriptor — the leaf package never spawns; the impure executor (agentic-utils) reads this and is
 * the only place a subprocess runs.
 * @public
 */
export type DriverInstallDescriptor =
  | {
      readonly installerShell: 'bash' | 'sh';
      readonly method: 'curl-shell';
      readonly url: string;
    }
  | { readonly method: 'npm'; readonly packageName: string };

/**
 * @description How a driver's CLI updates itself. `method: 'command'` runs the CLI's own self-update
 * subcommand (`<binary> <argv...>`, e.g. `claude update`, `opencode upgrade`); `method: 'reinstall'`
 * re-runs the install descriptor, whatever its method (idempotent latest-version installers). Pure
 * descriptor only.
 * @public
 */
export type DriverUpdateDescriptor =
  | { readonly argv: readonly string[]; readonly method: 'command' }
  | { readonly method: 'reinstall' };

/**
 * @description What a driver's {@link AgentDriver.parseOutput} extracts from the raw stdout of one
 * run. `text` is what text-mode stdout would have been (the engine then merges stderr into it);
 * `usageLimit` is non-null when the run was stopped by a subscription usage limit; `accountError`
 * is non-null when its account cannot serve requests at all (no credit, a bad key, no access).
 * @public
 */
export interface DriverParsedOutput {
  readonly accountError: AgentAccountError | null;
  readonly text: string;
  readonly usageLimit: UsageLimit | null;
}

/**
 * @description A single agent CLI, described once. Contributed via `defineDriver` and looked up
 * through the registry. `buildShellCommand` returns a `shell: true` command string and may throw
 * `UnsupportedDriverModeError` when the CLI has no viable headless mode.
 * @public
 */
export interface AgentDriver {
  /** Env var holding an absolute path override for {@link binary}, when set. */
  readonly binEnv?: string;
  /** Binary name resolved off PATH unless {@link binEnv} overrides it (e.g. `cursor-agent`). */
  readonly binary: string;
  readonly buildShellCommand: (config: DriverInvocationConfig) => string;
  readonly capabilities: DriverCapabilities;
  /**
   * Variables this CLI's child always gets, computed from the parent env (`process.env` +
   * `config.env`) and merged over the allowlisted child env. Cursor uses it to point `CURSOR_CONFIG_DIR`
   * at an attribution-off config. Omitted ⇒ nothing added.
   */
  readonly childEnv?: (
    env: NodeJS.ProcessEnv,
  ) => Readonly<Record<string, string>>;
  /** How discovery enumerates this CLI's models; omitted ⇒ availability-only (`models: []`). */
  readonly discoverModels?: DriverModelListing;
  /**
   * The host-login variables this CLI needs from the host (its API key, config dir, …) on top of
   * the base keys. The single source both the run engine and the chat adapters read, so a child
   * gets exactly what its own login needs and none of the server's secrets.
   */
  readonly hostEnv: DriverHostEnv;
  /** Stable driver id (also a `DriverId`). */
  readonly id: string;
  /**
   * How this CLI is installed on the host (the registry is the single source of truth).
   * Omitted ⇒ not installable through the in-stack setup feature.
   */
  readonly install?: DriverInstallDescriptor;
  /** Human/iteration label, e.g. `claude-code`, `cursor-agent`. */
  readonly label: string;
  /**
   * Optional structured-output parser. A driver whose command emits machine-readable stdout
   * (Claude: `--output-format stream-json`) supplies this so the engine can recover the same text a
   * plain-text run would have printed AND surface out-of-band signals such as a usage limit. The
   * engine applies it to the collected RAW stdout before the `stdout\nstderr` merge. Omitted for
   * every driver whose stdout is already the final text.
   */
  readonly parseOutput?: (stdout: string) => DriverParsedOutput;
  /**
   * Workspace-relative paths of the hook plugin payloads THIS CLI should be pointed at, for
   * drivers that advertise `capabilities.pluginDir` — one `--plugin-dir` each, in order. OT ships
   * telemetry, workflow and guards as separate plugins, so a driver typically names several.
   * Per-driver rather than global because a payload's hook config names one tool's events; a
   * shared payload loads under a second tool and records nothing. Omitted ⇒ the resolver falls
   * back to `[OPENTHROTTLE_PLUGIN_DIR_REL]`.
   */
  readonly pluginDirRels?: readonly string[];
  /**
   * Optional live renderer, the streaming counterpart of {@link parseOutput}. When set, the async
   * engine line-buffers STDOUT and forwards to `config.onChunk` only what this returns for each
   * complete line (the engine appends the trailing `\n`; `null` skips the line), so a structured
   * format such as NDJSON never reaches a human-facing sink raw. stderr chunks are forwarded
   * unchanged, and `parseOutput` still sees the raw stdout. Drivers without it stream byte-identical
   * chunks. The sync engine has no `onChunk` and ignores it.
   */
  readonly renderOutputLine?: (line: string) => string | null;
  /**
   * How this CLI updates itself. Omitted ⇒ falls back to re-running {@link install} (when present).
   */
  readonly update?: DriverUpdateDescriptor;
  /** Args probing presence + version; default `['--version']`. */
  readonly versionArgs: readonly string[];
}
