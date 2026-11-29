import type {
  ChatCheckoutKindValue,
  ChatCheckoutOption,
  ChatModelOption,
  ChatPersonaOption,
} from '@openthrottle/react-router-chat';

import { AGENT_NOT_SIGNED_IN_SUFFIX } from '../data/copy';
import type { ChatAgentRuntime } from '../types';
import {
  cliGroupId,
  encodeCliEndpointOptionId,
  encodeCliOptionId,
  encodeModelOptionId,
  openaiGroupId,
} from './chat-model-option';
import { isEmbeddingModelName } from './isEmbeddingModelName';

/**
 * @description Shared GraphQL-discovery → composer toolbar-option mappers and the
 * chat-options response contract, consumed by BOTH openthrottle-developer and
 * openthrottle-admin (each previously carried a drifted copy — the admin app was
 * even missing the driver×endpoint join). The inputs are hand-written STRUCTURAL
 * types (not generated GraphQL types) — the same pattern `react-router-chat`'s
 * `conversation-stream.ts` uses — so this pure logic lives once in the shared
 * package and each app's generated discovery payload is structurally assignable.
 * The pure encode/group id helpers this builds on live in `./chat-model-option`.
 */

/** @description Docker-only host: reachable from a containerized server, not always from the driver process. */
const DOCKER_INTERNAL_HOST = 'host.docker.internal';

/**
 * @description A discovered local OpenAI-compatible endpoint and the models it serves.
 * Structural subset of the app-generated `discoverLocalModels` endpoint.
 * @public
 */
export interface DiscoveredLocalEndpoint {
  readonly baseUrl: string;
  readonly host: string;
  readonly models: readonly string[];
  readonly provider?: string | null;
  /**
   * The subset of {@link models} that accept image input. Optional because the
   * admin app's discovery query does not select it; a missing value means no
   * model is vision-capable (the safe default).
   */
  readonly visionModels?: readonly string[];
}

/** @description The `discoverLocalModels` payload the mappers read. @public */
export interface DiscoveredLocalModels {
  readonly endpoints: readonly DiscoveredLocalEndpoint[];
}

/**
 * @description A discovered agent CLI model with the current user's per-model preferences.
 * Structural subset of the app-generated `discoverAgentClis` `modelOptions` row.
 * @public
 */
export interface DiscoveredAgentCliModelOption {
  /**
   * Effective per-user enablement (agent-OFF already folded in server-side): a
   * `false` model is dropped from the composer options.
   */
  readonly enabled: boolean;
  /** Whether the user favorited this model — floats it into the Favorites group. */
  readonly favorite: boolean;
  readonly model: string;
}

/**
 * @description A discovered agent CLI backend. Structural subset of the app-generated
 * `discoverAgentClis` agent.
 * @public
 */
export interface DiscoveredAgentCli {
  /**
   * Auth state of the agent CLI. Optional because the admin app's discovery
   * query does not select it; a missing value is treated as `unknown`.
   */
  readonly authState?: { readonly status: string };
  /**
   * Chat-runtime capabilities. Optional because the admin app's discovery query
   * does not select it; a missing value is treated as `approvals: false`.
   */
  readonly capabilities?: {
    readonly approvals: boolean;
    readonly editApprovals: boolean;
    readonly imageInput: boolean;
  };
  readonly chatCapable: boolean;
  readonly driver: string;
  /**
   * Whether the current user has left this agent enabled. Optional because the
   * admin app's discovery query does not select it; a missing value is treated
   * as enabled (the server default is all-enabled), so only an explicit `false`
   * hides the agent (and its models) from the composer options.
   */
  readonly enabled?: boolean;
  readonly label: string;
  /**
   * Per-model enabled + favorite state. Preferred over {@link models} when
   * present; optional because the admin app's discovery query does not select it
   * (it falls back to the flat `models` list, all enabled + unfavorited).
   */
  readonly modelOptions?: readonly DiscoveredAgentCliModelOption[];
  /**
   * Flat model-id list (the deprecated server field). Optional because a query
   * may select only {@link modelOptions} instead; a missing value with no
   * `modelOptions` means the driver lists no models.
   */
  readonly models?: readonly string[];
  /**
   * Whether the driver accepts a custom OpenAI-compatible base URL — read only
   * by {@link toDriverEndpointChatOptions}. Optional because the admin app's
   * discovery query does not select it (it never offers the driver×endpoint
   * join); a missing value is treated as not-capable.
   */
  readonly supportsCustomBaseUrl?: boolean;
}

/** @description The `discoverAgentClis` payload the mappers read. @public */
export interface DiscoveredAgentClis {
  readonly agents: readonly DiscoveredAgentCli[];
}

/**
 * @description A registry persona (custom_prompts, promptType=PERSONAS). Structural subset of
 * the app-generated `customPrompts` row.
 * @public
 */
export interface DiscoveredPersonaPrompt {
  readonly description?: string | null;
  readonly id: string;
  readonly title: string;
}

/**
 * @description A registered local checkout selectable as the working directory for a CLI
 * agent. Shared so both apps' `models.server` and the composer surfaces agree on
 * the shape.
 * @public
 */
export interface RepositoryOption {
  /**
   * The branch the checkout is actually on, once an inspection scan has
   * reported it. Shown as a chip beside the row so two checkouts of the same
   * repository are tellable apart. Never the repository default.
   */
  readonly branch?: string;
  /** The repository's default branch; the labelled fallback before the first scan. */
  readonly defaultBranch: string | undefined;
  readonly displayName: string;
  /**
   * Absolute path on the server host. The disambiguation fallback for a
   * provisional, local-only checkout that has no remote to derive `owner/name`
   * from.
   */
  readonly filesystemPath?: string;
  readonly id: string;
  /**
   * Whether this is the repository's primary clone or a linked worktree. The
   * picker lists primaries first and nests worktrees beneath them.
   */
  readonly kind?: ChatCheckoutKindValue;
  /** Linked OpenThrottle project name, when the checkout has one. Searchable. */
  readonly projectName?: string;
  /**
   * Origin remote URL, in whatever shape git recorded it. Parsed at RENDER time
   * by `parseRepositoryRemote` into `{ host, owner, name }` — deliberately not
   * pre-split here, so there is one source of truth for the normalization.
   */
  readonly remoteUrl?: string;
}

/**
 * @description JSON shape returned by the `/resources/chat-options` resource route to the
 * global header chat's option-data fetcher. Single-sourced so the developer and
 * admin routes cannot drift.
 * @public
 */
export interface ChatOptionsResponse {
  /** Live per-agent runtime facts, keyed by backend id. */
  readonly agentRuntimes: Readonly<Record<string, ChatAgentRuntime>>;
  /** Discovered local OpenAI models followed by allowlisted agent CLIs. */
  readonly models: readonly ChatModelOption[];
  readonly personas: readonly ChatPersonaOption[];
  readonly repositories: readonly RepositoryOption[];
}

/** @description An endpoint's chat-capable models: embedding-only models cannot chat. */
function chatModelsOf(endpoint: DiscoveredLocalEndpoint): readonly string[] {
  return endpoint.models.filter((model) => !isEmbeddingModelName(model));
}

/**
 * @description Flatten discovered endpoints × models into composer toolbar options, grouped
 * (for the model picker) by provider/endpoint.
 * @public
 */
export function toChatModelOptions(
  discovery: DiscoveredLocalModels,
): ChatModelOption[] {
  return discovery.endpoints.flatMap((endpoint) => {
    const providerOrHost = endpoint.provider ?? endpoint.host;
    return chatModelsOf(endpoint).map((model) => ({
      description: providerOrHost,
      groupId: openaiGroupId(providerOrHost),
      id: encodeModelOptionId(endpoint.baseUrl, model),
      imageInput: endpoint.visionModels?.includes(model) ?? false,
      label: model,
    }));
  });
}

/**
 * @description Project each discovered agent's live runtime facts (ACP approvals, auth
 * status), keyed by backend id. Missing fields degrade to `approvals: false`,
 * `editApprovals: false`, `imageInput: false`, `authStatus: 'unknown'`.
 * @public
 */
export function toAgentRuntimes(
  discovery: DiscoveredAgentClis,
): Readonly<Record<string, ChatAgentRuntime>> {
  return Object.fromEntries(
    discovery.agents.map((agent) => [
      agent.driver,
      {
        approvals: agent.capabilities?.approvals ?? false,
        authStatus: agent.authState?.status ?? 'unknown',
        editApprovals: agent.capabilities?.editApprovals ?? false,
        imageInput: agent.capabilities?.imageInput ?? false,
      },
    ]),
  );
}

function agentSubLabel(agent: DiscoveredAgentCli): string {
  if (agent.authState?.status === 'unauthenticated') {
    return `${agent.label} · ${AGENT_NOT_SIGNED_IN_SUFFIX}`;
  }
  return agent.label;
}

function resolveAgentModelEntries(
  agent: DiscoveredAgentCli,
): { favorite: boolean; model: string }[] {
  if (agent.modelOptions == null) {
    return (agent.models ?? []).map((model) => ({ favorite: false, model }));
  }
  return agent.modelOptions
    .filter((option) => option.enabled)
    .map((option) => ({ favorite: option.favorite, model: option.model }));
}

/**
 * @description The user-facing models of an agent, resolved to `{ model, favorite }` pairs.
 * Prefers the per-model `modelOptions` (dropping user-disabled models and
 * carrying the favorite flag); falls back to the flat `models` list (all shown,
 * none favorited) when the discovery query did not select `modelOptions`.
 * Favorites are ordered first so they lead their picker group.
 */
function resolveAgentModels(
  agent: DiscoveredAgentCli,
): { favorite: boolean; model: string }[] {
  const resolved = resolveAgentModelEntries(agent);

  // Favorites first, otherwise stable in discovery order.
  return resolved
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      if (a.entry.favorite !== b.entry.favorite) {
        return a.entry.favorite ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map(({ entry }) => entry);
}

/**
 * @description Map discovered agent CLIs into composer toolbar options. Only chat-capable
 * drivers the user has NOT disabled are offered (a driver without a streaming
 * chat adapter — none today — would be discoverable but not offered; a disabled
 * agent is hidden here and its models drop out transitively). Each of a driver's
 * ENABLED models becomes its own option (id `backend|model`, e.g. `cursor|gpt-5.2`),
 * favorited models flagged (`favorite: true`) and ordered first; a driver with no
 * listable models falls back to a single bare-backend option at its default model.
 * Each driver gets its own picker rail group keyed on its backend
 * ({@link cliGroupId}), with the driver label as each row's sub-label to
 * disambiguate same-named models.
 * @public
 */
export function toAgentChatOptions(
  discovery: DiscoveredAgentClis,
): ChatModelOption[] {
  return discovery.agents
    .filter((agent) => agent.chatCapable && agent.enabled !== false)
    .flatMap((agent) => {
      const models = resolveAgentModels(agent);
      const subLabel = agentSubLabel(agent);
      if (models.length === 0) {
        // Distinguish "driver lists no models" (→ a single bare-backend option
        // at its default model) from "every model disabled" (→ offer nothing).
        const listedCount =
          agent.modelOptions?.length ?? agent.models?.length ?? 0;
        if (listedCount > 0) {
          return [];
        }
        return [
          {
            description: agent.label,
            groupId: cliGroupId(agent.driver),
            id: agent.driver,
            label: agent.label,
            subLabel,
          },
        ];
      }

      return models.map(({ favorite, model }) => ({
        description: agent.label,
        favorite,
        groupId: cliGroupId(agent.driver),
        id: encodeCliOptionId(agent.driver, model),
        label: model,
        subLabel,
      }));
    });
}

function describeDriverEndpoint(
  driverLabel: string,
  vantage: string,
  host: string,
): string {
  const prefix = `${driverLabel} · ${vantage}`;
  if (host === DOCKER_INTERNAL_HOST) {
    return `${prefix} (may be unreachable outside Docker)`;
  }
  return `${prefix} (local)`;
}

/**
 * @description Join discovered agent CLIs with discovered local endpoints into "driver ×
 * local endpoint/model" composer options. Only base-URL-capable, chat-capable
 * drivers the user has NOT disabled are offered (claude/cursor can't consume a
 * raw OpenAI-compatible endpoint; a disabled agent drops out here too); each
 * option pairs such a driver with every discovered endpoint × model. Grouped
 * under the driver's own rail ({@link cliGroupId}); the endpoint's provider/host
 * is surfaced in the description so the network vantage is visible (a
 * `host.docker.internal` endpoint is flagged, since it may be unreachable from a
 * driver process running outside that Docker network).
 * @public
 */
export function toDriverEndpointChatOptions(
  agents: DiscoveredAgentClis,
  localModels: DiscoveredLocalModels,
): ChatModelOption[] {
  const capableDrivers = agents.agents.filter(
    (agent) =>
      agent.chatCapable &&
      agent.enabled !== false &&
      agent.supportsCustomBaseUrl,
  );

  return capableDrivers.flatMap((agent) =>
    localModels.endpoints.flatMap((endpoint) => {
      const vantage = endpoint.provider ?? endpoint.host;
      const description = describeDriverEndpoint(
        agent.label,
        vantage,
        endpoint.host,
      );

      return chatModelsOf(endpoint).map((model) => ({
        description,
        groupId: cliGroupId(agent.driver),
        id: encodeCliEndpointOptionId(agent.driver, endpoint.baseUrl, model),
        imageInput: endpoint.visionModels?.includes(model) ?? false,
        label: model,
        subLabel: agent.label,
      }));
    }),
  );
}

/**
 * @description Derive all three composer model lists from the two (independently nullable)
 * discovery payloads: local models, agent CLIs, and the driver×local-endpoint
 * join. Each list degrades to `[]` independently on a discovery gap; the
 * driver×endpoint join needs both payloads. Concatenation order is
 * `[...local, ...agents, ...driverEndpoint]`.
 * @public
 */
export function composeModelOptions(
  localModels: DiscoveredLocalModels | null,
  agents: DiscoveredAgentClis | null,
): ChatModelOption[] {
  return [
    ...(localModels ? toChatModelOptions(localModels) : []),
    ...(agents ? toAgentChatOptions(agents) : []),
    ...(agents && localModels
      ? toDriverEndpointChatOptions(agents, localModels)
      : []),
  ];
}

/**
 * @description Map registry personas into the composer's persona selector options, so a
 * selected personaId is a real registry id the server resolves to a system
 * prompt.
 * @public
 */
export function toPersonaOptions(
  personas: readonly DiscoveredPersonaPrompt[],
): ChatPersonaOption[] {
  return personas.map((persona) => ({
    description: persona.description ?? undefined,
    id: persona.id,
    label: persona.title,
  }));
}

/**
 * @description Map registered local checkouts into the composer's checkout-selector options,
 * carrying the identity fields through so the picker can group, search and
 * disambiguate. Shared because BOTH composer controllers (the developer app's
 * `useHomeComposer` and this package's `useHeaderChatController`) need the same
 * mapping — they each carried a copy that only forwarded `id` + `label`.
 * @public
 */
export function toCheckoutOptions(
  repositories: readonly RepositoryOption[],
): ChatCheckoutOption[] {
  return repositories.map((repository) => ({
    branch: repository.branch,
    defaultBranch: repository.defaultBranch,
    filesystemPath: repository.filesystemPath,
    id: repository.id,
    kind: repository.kind,
    label: repository.displayName,
    projectName: repository.projectName,
    remoteUrl: repository.remoteUrl,
  }));
}

/**
 * @description The four per-app discovery loaders (each already bound to the request and
 * degrading to `[]` on failure) that {@link buildChatOptionsResponse} orchestrates
 * into a {@link ChatOptionsResponse}.
 * @public
 */
export interface ChatDiscoveryLoaders {
  loadAgentClis(): Promise<{
    readonly models: ChatModelOption[];
    readonly runtimes: Readonly<Record<string, ChatAgentRuntime>>;
  }>;
  loadDiscoveredModels(): Promise<ChatModelOption[]>;
  loadPersonas(): Promise<ChatPersonaOption[]>;
  loadRepositories(): Promise<RepositoryOption[]>;
}

/**
 * @description Orchestrate the four discovery loaders into the `/resources/chat-options`
 * response (local models followed by agent CLIs, personas and repositories
 * passed through). Shared so the developer and admin resource routes cannot
 * drift in how they shape the response.
 * @public
 */
export async function buildChatOptionsResponse(
  loaders: ChatDiscoveryLoaders,
): Promise<ChatOptionsResponse> {
  const [localModels, agentClis, repositories, personas] = await Promise.all([
    loaders.loadDiscoveredModels(),
    loaders.loadAgentClis(),
    loaders.loadRepositories(),
    loaders.loadPersonas(),
  ]);

  return {
    agentRuntimes: agentClis.runtimes,
    models: [...localModels, ...agentClis.models],
    personas,
    repositories,
  };
}
