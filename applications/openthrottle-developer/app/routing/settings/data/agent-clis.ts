/**
 * @description Display catalog for the finite set of agent CLIs surfaced on /settings/agents, plus a
 * pure helper that merges it with the server's `discoverAgentClis` result (which returns only the
 * AVAILABLE CLIs) into a per-CLI installed/not-installed status list.
 *
 * `@openthrottle/openthrottle-drivers` cannot be imported into the browser bundle (node-only
 * modules), so {@link AGENT_CLI_DRIVERS} is a browser-safe mirror of the driver ids. The catalog
 * is `Record<AgentCliDriver, …>` so a driver cannot exist without a label and an install link.
 * `__tests__/agent-cli-registry-parity.test.ts` holds that mirror to `ALL_DRIVERS` at test time
 * (tests run in node).
 */

export const AGENT_CLI_DRIVERS = {
  antigravity: 'antigravity',
  claude: 'claude',
  codex: 'codex',
  cursor: 'cursor',
  grok: 'grok',
  opencode: 'opencode',
} as const;

export type AgentCliDriversKey = keyof typeof AGENT_CLI_DRIVERS;
/** @description A driver id the setup page can display. */
export type AgentCliDriversValue =
  (typeof AGENT_CLI_DRIVERS)[AgentCliDriversKey];

/** @description One agent CLI the setup page can display, keyed by the driver-id driver discriminator. */
export interface AgentCliCatalogEntry {
  /**
   * Installer URL (shown as a reference link; the actual install runs server-side). Matches the
   * driver's own `install.url`; the parity test enforces that.
   */
  readonly installUrl: string;
  /**
   * Human-friendly display label. Genuinely local, NOT a duplicate of the driver's `label`: the
   * driver's is the binary-ish name (`claude-code`, `cursor-agent`) and this is the product name.
   */
  readonly label: string;
}

/**
 * @description Display metadata per driver. Exhaustive over {@link AgentCliDriversValue}: a driver cannot be
 * listed without a label and an install link.
 */
export const AGENT_CLI_CATALOG: Record<
  AgentCliDriversValue,
  AgentCliCatalogEntry
> = {
  antigravity: {
    installUrl: 'https://antigravity.google/cli/install.sh',
    label: 'Antigravity',
  },
  claude: {
    installUrl: 'https://claude.ai/install.sh',
    label: 'Claude Code',
  },
  codex: {
    installUrl: 'https://chatgpt.com/codex/install.sh',
    label: 'Codex',
  },
  cursor: {
    installUrl: 'https://cursor.com/install',
    label: 'Cursor Agent',
  },
  grok: {
    installUrl: 'https://x.ai/cli/install.sh',
    label: 'Grok',
  },
  opencode: {
    installUrl: 'https://opencode.ai/v2/install',
    label: 'OpenCode',
  },
};

/** @description One model of an agent CLI with the current user's per-model preferences. */
export interface AgentCliModelStatus {
  /** Effective per-user enablement (agent-OFF already folded in server-side). */
  readonly enabled: boolean;
  /** Whether the user favorited this model. */
  readonly favorite: boolean;
  readonly model: string;
}

/** @description One available (installed) CLI as returned by the discoverAgentClis query. */
export interface AvailableAgentCli {
  readonly driver: string;
  /** Per-user enablement (false = the user disabled this agent). */
  readonly enabled: boolean;
  readonly label: string;
  /** Per-model enabled + favorite state (supersedes the deprecated flat models list). */
  readonly modelOptions: readonly AgentCliModelStatus[];
  readonly version?: string | null;
}

/** @description Per-CLI merged status for the setup table. */
export interface AgentCliStatus {
  readonly driver: string;
  /**
   * Per-user enablement. Only an installed (available) CLI carries the server's value; a
   * not-installed catalog entry defaults to enabled (there is nothing to disable yet).
   */
  readonly enabled: boolean;
  readonly installUrl: string;
  readonly installed: boolean;
  readonly label: string;
  /** Per-model enabled + favorite state, in discovery order. Empty when the CLI lists no models. */
  readonly modelOptions: readonly AgentCliModelStatus[];
  /** Flat model-id list derived from {@link modelOptions}, for compact summaries. */
  readonly models: readonly string[];
  readonly version: string | null;
}

/** @description Toolbar filter for the setup table: all rows, only enabled, or only installed. */
export const AGENT_CLI_FILTERS = ['all', 'enabled', 'installed'] as const;

/** @description One of the {@link AGENT_CLI_FILTERS} values. */
export type AgentCliFilter = (typeof AGENT_CLI_FILTERS)[number];

/** @description One agent CLI whose credential setup needs attention (from `claude auth status`). */
export interface AgentCliAuthWarning {
  readonly driver: string;
  readonly label: string;
  readonly warning: string;
}

/** @description Which agent setup action a run performs. */
export type AgentSetupMode = 'install' | 'update';

/** @description A setup run still streaming output. */
export interface AgentSetupRunRunning {
  readonly kind: 'running';
}

/** @description A setup run that finished cleanly. */
export interface AgentSetupRunSucceeded {
  readonly kind: 'succeeded';
}

/** @description A setup run that failed; `exitCode` is null when the process never exited normally. */
export interface AgentSetupRunFailed {
  readonly error: string | null;
  readonly exitCode: number | null;
  readonly kind: 'failed';
}

/** @description Lifecycle of one install/update run, as shown in the setup log dialog. */
export type AgentSetupRunStatus =
  AgentSetupRunFailed | AgentSetupRunRunning | AgentSetupRunSucceeded;

/** @description The slice of a discovered agent needed to surface its auth warning. */
export interface AgentCliAuthSource {
  readonly auth?: { readonly warning?: string | null } | null;
  readonly driver: string;
  readonly label: string;
}
