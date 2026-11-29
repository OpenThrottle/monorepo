import type {
  ChatBackendCapabilities,
  ChatModelOption,
  ChatPersonaOption,
} from '@openthrottle/react-router-chat';

import { capabilitiesForChatOption } from '../config/chat-capabilities';
import type { ChatToolbarState } from '../data/chat-toolbar-state';
import type { ChatAgentRuntime } from '../types';
import { decodeChatOption } from './chat-model-option';
import { isEmbeddingModelName } from './isEmbeddingModelName';

/**
 * @description Minimal repository shape the reconciler matches persisted selections against —
 * only the `id` is needed. Any richer app-side repository option (e.g.
 * `{ id, displayName }`) is structurally assignable.
 * @public
 */
export interface ReconcileRepositoryOption {
  readonly id: string;
}

/**
 * @description Current loader-derived option lists the persisted selections are validated
 * against. `personas` is the list the toolbar actually renders (registry
 * personas, or the mock fallback), so a reconciled `personaId` always maps to a
 * visible option.
 * @public
 */
export interface ReconcileChatToolbarOptions {
  /**
   * Live per-agent runtime facts keyed by backend id; refines the capability
   * descriptor (e.g. ACP offers all permission modes). Optional so existing
   * callers keep the static behavior.
   */
  readonly agentRuntimes?: Readonly<Record<string, ChatAgentRuntime>>;
  readonly models: readonly ChatModelOption[];
  readonly personas: readonly ChatPersonaOption[];
  readonly repositories: readonly ReconcileRepositoryOption[];
}

/**
 * @description The first option that can chat — the seed when nothing persisted
 * resolves. Skips embedding-only models so a discovery list led by one (Ollama's
 * `all-minilm`) never preselects a model that cannot answer. Undefined when
 * no option can chat — an empty selection beats an unusable one.
 */
function firstChatModelId(
  models: readonly ChatModelOption[],
): string | undefined {
  const chatModel = models.find((model) => {
    const name = decodeChatOption(model.id)?.model ?? model.label;
    return !isEmbeddingModelName(name);
  });
  return chatModel?.id;
}

/** @description Hostname of a discovered endpoint `baseUrl`, ignoring port; null if unparseable. */
function hostOf(baseUrl: string): string | null {
  try {
    return new URL(baseUrl).hostname;
  } catch {
    return null;
  }
}

/**
 * @description Re-resolve a persisted `modelId` against the current options,
 * keeping the user's pick across endpoint churn instead of snapping to
 * the first chat model. Precedence: exact id → (openai) same model name + same host
 * ignoring port → exactly one same-name candidate anywhere → first chat model; a
 * stale CLI model override (`cursor|gpt-5.2`) degrades to the bare backend
 * (`cursor`, or another same-backend override) before the first chat model. Never guesses
 * between multiple different-host endpoints serving the same model name.
 */
function resolveModelId(
  persistedId: string,
  models: readonly ChatModelOption[],
): string | undefined {
  if (models.some((model) => model.id === persistedId)) {
    return persistedId;
  }

  const decoded = decodeChatOption(persistedId);
  if (decoded == null) {
    return firstChatModelId(models);
  }

  // `baseUrl != null` discriminates the openai variant (the CLI variant's
  // `backend` is a bare `string`, so `=== 'openai'` cannot narrow the union).
  if (decoded.baseUrl != null) {
    const persistedHost = hostOf(decoded.baseUrl);
    const sameModel = models.filter((model) => {
      const candidate = decodeChatOption(model.id);
      return candidate?.baseUrl != null && candidate.model === decoded.model;
    });

    // The moved-endpoint case: same model name on the same host, new port.
    const sameHost = sameModel.find((model) => {
      const candidate = decodeChatOption(model.id);
      return (
        candidate?.baseUrl != null &&
        persistedHost != null &&
        hostOf(candidate.baseUrl) === persistedHost
      );
    });
    if (sameHost != null) {
      return sameHost.id;
    }

    // Unambiguous: exactly one same-name candidate anywhere.
    if (sameModel.length === 1) {
      return sameModel[0]?.id;
    }

    return firstChatModelId(models);
  }

  // A CLI backend with a now-stale model override → keep the backend, degrade.
  if (decoded.model != null) {
    const sameBackend = models.filter((model) => {
      const candidate = decodeChatOption(model.id);
      return (
        candidate != null &&
        candidate.backend !== 'openai' &&
        candidate.backend === decoded.backend
      );
    });
    const bare = sameBackend.find((model) => model.id === decoded.backend);
    if (bare != null) {
      return bare.id;
    }
    if (sameBackend.length > 0) {
      return sameBackend[0]?.id;
    }
  }

  return firstChatModelId(models);
}

/**
 * @description Resolve the effective checkout selection, primary first.
 *
 * In order: a backend that does not run in a repository gets nothing; ids that
 * have vanished from the loader list are dropped; the remainder is truncated to
 * the backend's `maxRepositories` cap; and an empty result seeds the first
 * available repository so the composer is never left unselectable.
 *
 * Truncation is SILENT and keeps the leading entries. Switching from a
 * multi-directory backend to a single-directory one is an innocuous action, and
 * a stale three-repo blob must not error or blank the composer — it must
 * quietly become one, with the primary (index 0) preserved, because that entry
 * is the process cwd.
 */
function resolveRepositoryIds(
  persisted: readonly string[],
  repositories: readonly ReconcileRepositoryOption[],
  capabilities: ChatBackendCapabilities,
): readonly string[] {
  if (!capabilities.requiresRepository) {
    return [];
  }

  const available = persisted
    .filter((id) => repositories.some((repository) => repository.id === id))
    .slice(0, Math.max(capabilities.maxRepositories, 1));

  if (available.length > 0) {
    return available;
  }

  const seed = repositories[0]?.id;

  return seed != null ? [seed] : [];
}

function resolvePersistedModelId(
  persistedId: string | undefined,
  models: readonly ChatModelOption[],
): string | undefined {
  if (persistedId == null) {
    return firstChatModelId(models);
  }
  return resolveModelId(persistedId, models);
}

function resolvePersonaId(
  persistedId: string | undefined,
  personas: readonly ChatPersonaOption[],
): string | undefined {
  const isStillListed = personas.some((persona) => persona.id === persistedId);
  if (persistedId != null && isStillListed) {
    return persistedId;
  }
  return personas[0]?.id;
}

/** @description Keep a capability-gated value only when the effective backend permits it. */
function keepIfAllowed<T>(
  value: T | null | undefined,
  allowed: readonly T[],
): T | undefined {
  if (value != null && allowed.includes(value)) {
    return value;
  }
  return undefined;
}

/**
 * @description Derive the *effective* toolbar selections from the persisted
 * blob and the current loader data. PURE and derive-only: it never mutates its
 * input and never writes back to storage — the stored blob only changes when the
 * user actively changes a control. This keeps a transient discovery gap (e.g. a
 * momentarily-down local endpoint) from clobbering a saved pick; the value
 * re-resolves on the next reload once rediscovered.
 *
 * Rules:
 * - `modelId`: kept when it exact-matches a current model id; otherwise
 *   re-resolved by {@link resolveModelId} (openai host+name churn, stale CLI
 *   overrides) before falling back to the first chat model (embedding-only
 *   models are never seeded).
 * - `personaId`: kept when still present in the current list, else the first
 *   available (or undefined when the list is empty).
 * - `repositoryIds`: see {@link resolveRepositoryIds}.
 * - `reasoning` / `serviceTier` / `permissionMode`: resolved as the effective
 *   backend's `perBackend` override (keyed by `decodeChatOption(modelId).backend`)
 *   falling back to the top-level global, THEN re-gated against the effective
 *   backend's {@link capabilitiesForChatOption}; a value the backend no longer
 *   permits is cleared. `perBackend` itself passes through unchanged (derive-only).
 * - `repositoryIds` is also emptied when the effective backend does not run in
 *   a repository (`requiresRepository === false`), since the checkout control
 *   is hidden for those backends.
 * @public
 */
export function reconcileChatToolbarState(
  persisted: ChatToolbarState,
  options: ReconcileChatToolbarOptions,
): ChatToolbarState {
  const { agentRuntimes, models, personas, repositories } = options;

  const modelId = resolvePersistedModelId(persisted.modelId, models);
  const personaId = resolvePersonaId(persisted.personaId, personas);

  const decoded = modelId != null ? decodeChatOption(modelId) : null;
  const capabilities = capabilitiesForChatOption(
    decoded,
    decoded != null ? agentRuntimes?.[decoded.backend] : undefined,
  );

  const repositoryIds = resolveRepositoryIds(
    persisted.repositoryIds,
    repositories,
    capabilities,
  );

  // Per-backend override (keyed by the effective backend token) layered over the
  // global fallback, then capability-gated against the effective backend.
  const backendPrefs =
    decoded != null ? persisted.perBackend[decoded.backend] : undefined;

  const effectivePermissionMode =
    backendPrefs?.permissionMode ?? persisted.permissionMode;
  const permissionMode = keepIfAllowed(
    effectivePermissionMode,
    capabilities.permissionModes,
  );

  const effectiveReasoning = backendPrefs?.reasoning ?? persisted.reasoning;
  const reasoning = keepIfAllowed(
    effectiveReasoning,
    capabilities.reasoningLevels,
  );

  const effectiveServiceTier =
    backendPrefs?.serviceTier ?? persisted.serviceTier;
  const serviceTier = keepIfAllowed(
    effectiveServiceTier,
    capabilities.serviceTiers,
  );

  return {
    mode: persisted.mode,
    modelId,
    perBackend: persisted.perBackend,
    permissionMode,
    // Persist is never capability-gated — every backend can run persisted or
    // Private — so it passes through unchanged.
    persist: persisted.persist,
    personaId,
    reasoning,
    // A user preference, not a capability-gated pick: passes through unchanged.
    rememberPermissionMode: persisted.rememberPermissionMode,
    repositoryIds,
    serviceTier,
    version: persisted.version,
  };
}
