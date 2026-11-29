import type { ChatBackendCapabilities } from '@openthrottle/react-router-chat';
import type { ChatPermissionModeValue } from '@openthrottle/react-router-chat';
import {
  CHAT_PERMISSION_MODE,
  CHAT_REASONING_LEVEL,
} from '@openthrottle/react-router-chat';

import type { ChatAgentRuntime } from '../types';
import type { DecodedChatOption } from '../utils/chat-model-option';

/**
 * @description Per-backend capability descriptors for the chat composer — the
 * CONTROL SURFACE the toolbar gates on.
 *
 * WHICH backends/models the composer offers is registry-derived: agent-CLI
 * discovery (`discoverAgentClis`) projects `@openthrottle/openthrottle-drivers`'
 * `ALL_DRIVERS` and surfaces, per driver, its `chatCapable` flag and `models`.
 * The drivers registry is a Node package (its engine imports `child_process`),
 * so it is NOT imported into this browser bundle; the registry-derived facts
 * arrive over discovery instead.
 *
 * These descriptors are hand-authored HERE (browser-safe) but are the ADVERTISED
 * half of an "advertised == honored" contract with the server-side argv/request
 * builders in `@openthrottle/openthrottle-agentic-utils`. A drift-guard test
 * (node-side, where it may import the builders) asserts that every level/mode a
 * backend advertises below maps to a concrete flag the matching adapter emits,
 * and that no backend advertises a control its adapter drops — so the two halves
 * cannot silently diverge.
 */

/**
 * @description Cap for a backend with no notion of an additional granted directory: the
 * composer stays single-select. This is the conservative default — a driver
 * only leaves it by demonstrating a repeatable directory flag its adapter
 * actually emits.
 */
const SINGLE_REPOSITORY_CAP = 1;

/**
 * @description Cap for a backend whose CLI accepts a repeatable `--add-dir`. Four is a UX
 * ceiling rather than a CLI limit: past a handful of granted directories the
 * trigger's `+N` affordance stops being readable and the agent's context stops
 * being focused.
 */
const MULTI_REPOSITORY_CAP = 4;

/**
 * @description Local OpenAI-compatible endpoints: a plain completion against a discovered
 * LOCAL endpoint. No repository, no permission surface, and no service tier
 * (a cloud-only concept). Reasoning IS forwarded best-effort as the OpenAI
 * `reasoning_effort` request param (honored by reasoning-capable local models),
 * so the reasoning control is offered.
 * @public
 */
export const OPENAI_BACKEND_CAPABILITIES: ChatBackendCapabilities = {
  maxRepositories: SINGLE_REPOSITORY_CAP,
  permissionModes: [],
  reasoningLevels: [
    CHAT_REASONING_LEVEL.low,
    CHAT_REASONING_LEVEL.medium,
    CHAT_REASONING_LEVEL.high,
  ],
  requiresRepository: false,
  serviceTiers: [],
  supervisedGatesEdits: true,
  supportsModelFlag: true,
};

/** @description All three composer permission postures, in UI order. */
const ALL_PERMISSION_MODES: readonly ChatPermissionModeValue[] = [
  CHAT_PERMISSION_MODE.supervised,
  CHAT_PERMISSION_MODE.autoAcceptEdits,
  CHAT_PERMISSION_MODE.fullAccess,
];

/**
 * @description Fallback for a chat-capable CLI backend that discovery surfaces but that has
 * no explicit entry below (e.g. a newly-added driver). Conservative: the common
 * CLI surface — all permission postures, the low/medium/high reasoning triple
 * every agent CLI honors, no service tier. The drift guard flags a known
 * backend that lacks an explicit descriptor, so this only ever covers genuinely
 * new drivers until they are characterized.
 * @public
 */
export const DEFAULT_CLI_BACKEND_CAPABILITIES: ChatBackendCapabilities = {
  maxRepositories: SINGLE_REPOSITORY_CAP,
  permissionModes: ALL_PERMISSION_MODES,
  reasoningLevels: [
    CHAT_REASONING_LEVEL.low,
    CHAT_REASONING_LEVEL.medium,
    CHAT_REASONING_LEVEL.high,
  ],
  requiresRepository: true,
  serviceTiers: [],
  supervisedGatesEdits: true,
  supportsModelFlag: true,
};

/**
 * @description Per-CLI-backend capabilities, keyed by the driver id (`decoded.backend`).
 * Each mirrors exactly what the backend's argv/request builder honors:
 * - reasoning: every backend maps it, but to different vocabularies — claude
 *   reaches `xhigh`/`max`; opencode reaches `max`; codex/grok/cursor top out at
 *   `high` (their CLIs' ceiling). Only the DISTINCT honored levels are listed.
 * - serviceTier: only cursor routes by tier (model-string `[fast=…]`); the rest
 *   have no tier flag.
 * - permissionMode: claude/codex/grok/opencode map all three to distinct flags;
 *   cursor has only two distinct headless postures (read-only `--mode ask` vs
 *   `--force`), so it advertises just those.
 * @public
 */
export const CHAT_BACKEND_CAPABILITIES: Readonly<
  Record<string, ChatBackendCapabilities>
> = {
  antigravity: {
    // agy already emits `--add-dir <cwd>` for its primary workspace and the
    // flag is repeatable, so additional context directories cost nothing extra.
    maxRepositories: MULTI_REPOSITORY_CAP,
    permissionModes: ALL_PERMISSION_MODES,
    // agy exposes no reasoning-effort flag; the model id carries it.
    reasoningLevels: [],
    requiresRepository: true,
    serviceTiers: [],
    supervisedGatesEdits: true,
    supportsModelFlag: true,
  },
  claude: {
    maxRepositories: MULTI_REPOSITORY_CAP,
    permissionModes: ALL_PERMISSION_MODES,
    reasoningLevels: [
      CHAT_REASONING_LEVEL.low,
      CHAT_REASONING_LEVEL.medium,
      CHAT_REASONING_LEVEL.high,
      CHAT_REASONING_LEVEL.extraHigh,
      CHAT_REASONING_LEVEL.max,
    ],
    requiresRepository: true,
    serviceTiers: [],
    supervisedGatesEdits: true,
    supportsModelFlag: true,
  },
  codex: {
    maxRepositories: SINGLE_REPOSITORY_CAP,
    permissionModes: ALL_PERMISSION_MODES,
    reasoningLevels: [
      CHAT_REASONING_LEVEL.low,
      CHAT_REASONING_LEVEL.medium,
      CHAT_REASONING_LEVEL.high,
    ],
    requiresRepository: true,
    serviceTiers: [],
    supervisedGatesEdits: true,
    supportsModelFlag: true,
  },
  cursor: {
    maxRepositories: SINGLE_REPOSITORY_CAP,
    // Headless cursor has two distinct permission postures: read-only
    // `--mode ask` (supervised: no writes, no shell) and `--force` (run
    // everything). autoAcceptEdits has no distinct edits-only flag, so it is
    // not advertised.
    permissionModes: [
      CHAT_PERMISSION_MODE.supervised,
      CHAT_PERMISSION_MODE.fullAccess,
    ],
    // Reasoning + service tier are NOT separate controls for cursor — they are
    // baked into the model id (`cursor-agent models` lists concrete ids like
    // `claude-opus-4-8-high-fast`; the bracket form is rejected at run time). So
    // the model picker is the reasoning/tier selector, and neither control is
    // advertised here.
    reasoningLevels: [],
    requiresRepository: true,
    serviceTiers: [],
    supervisedGatesEdits: true,
    supportsModelFlag: true,
  },
  grok: {
    maxRepositories: SINGLE_REPOSITORY_CAP,
    permissionModes: ALL_PERMISSION_MODES,
    reasoningLevels: [
      CHAT_REASONING_LEVEL.low,
      CHAT_REASONING_LEVEL.medium,
      CHAT_REASONING_LEVEL.high,
    ],
    requiresRepository: true,
    serviceTiers: [],
    supervisedGatesEdits: true,
    supportsModelFlag: true,
  },
  opencode: {
    maxRepositories: SINGLE_REPOSITORY_CAP,
    permissionModes: ALL_PERMISSION_MODES,
    reasoningLevels: [
      CHAT_REASONING_LEVEL.low,
      CHAT_REASONING_LEVEL.medium,
      CHAT_REASONING_LEVEL.high,
      CHAT_REASONING_LEVEL.max,
    ],
    requiresRepository: true,
    serviceTiers: [],
    supervisedGatesEdits: true,
    supportsModelFlag: true,
  },
};

/**
 * @description Capabilities for the currently-selected composer option. OpenAI endpoints get
 * the completion descriptor; a CLI backend gets its per-driver descriptor (or
 * the conservative default for an as-yet-uncharacterized driver). When the
 * backend's live `runtime` reports `approvals` (chat runs over ACP), all three
 * permission postures are offered and `supervisedGatesEdits` follows the
 * runtime's `editApprovals`.
 * @public
 */
export function capabilitiesForChatOption(
  decoded: DecodedChatOption | null,
  runtime: ChatAgentRuntime | undefined = undefined,
): ChatBackendCapabilities {
  if (decoded == null || decoded.backend === 'openai') {
    return OPENAI_BACKEND_CAPABILITIES;
  }

  const base =
    CHAT_BACKEND_CAPABILITIES[decoded.backend] ??
    DEFAULT_CLI_BACKEND_CAPABILITIES;
  if (runtime?.approvals !== true) {
    return base;
  }

  return {
    ...base,
    permissionModes: ALL_PERMISSION_MODES,
    supervisedGatesEdits: runtime.editApprovals,
  };
}
