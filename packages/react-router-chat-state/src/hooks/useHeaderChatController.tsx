import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import type {
  ChatComposerAttachmentProps,
  ChatComposerControls,
  ChatComposerModeValue,
  ChatContextSource,
  ChatConversationSidebarProps,
  ChatMessage,
  ChatPermissionModeValue,
  ChatPersonaOption,
  ChatReasoningLevelValue,
  ChatServiceTierValue,
  ConversationStreamSubscriptionData,
  ConversationStreamSubscriptionVariables,
} from '@openthrottle/react-router-chat';
import {
  parseFileMentions,
  useAgenticChatTurn,
  useConversationList,
} from '@openthrottle/react-router-chat';
import type { GraphqlWsClient } from '@openthrottle/react-router-graphql';
import { useAtom, useAtomValue } from 'jotai';
import * as React from 'react';
import { useFetcher } from 'react-router';

import { capabilitiesForChatOption } from '../config/chat-capabilities';
import { chatContextMeterAtom } from '../data/atom.chat-context-meter';
import { chatToolbarStateAtom } from '../data/atom.chat-toolbar';
import { EMPTY_CHAT_OPTIONS } from '../data/chat-options';
import type { HeaderChatOptionsCache } from '../types';
import { acceptsImageInput } from '../utils/acceptsImageInput';
import {
  buildAttachmentFields,
  getAttachmentsDisabledReason,
  getAttachmentSendBlocker,
} from '../utils/attachment-send';
import { buildChatTurnFields } from '../utils/buildChatTurnFields';
import type { ChatOptionsResponse } from '../utils/chat-discovery-options';
import { toCheckoutOptions } from '../utils/chat-discovery-options';
import { buildModelGroups } from '../utils/chat-model-option';
import { decodeChatOption } from '../utils/chat-model-option';
import { reconcileChatToolbarState } from '../utils/reconcileChatToolbarState';
import { writeChatToolbarBackendPref } from '../utils/writeChatToolbarBackendPref';
import { useComposerAttachments } from './useComposerAttachments';
import { useSessionPermissionDecay } from './useSessionPermissionDecay';

/**
 * @description Host-provided wiring for {@link useHeaderChatController}. `streamClient` /
 * `streamDocument` feed the agentic turn subscription; `contextSources` and
 * `personasFallback` are the app's toolbar seeds; `optionsCache` is an optional
 * client-side discovery cache.
 * @public
 */
export interface UseHeaderChatControllerOptions {
  /**
   * Whether the host serves `/resources/attachments` (the image upload route).
   * When false the dialog hides paste/drop/picker entirely.
   */
  readonly attachmentsEnabled: boolean;
  readonly contextSources: readonly ChatContextSource[];
  readonly enabled: boolean;
  readonly optionsCache?: HeaderChatOptionsCache | null;
  readonly personasFallback: readonly ChatPersonaOption[];
  readonly streamClient: GraphqlWsClient | null;
  readonly streamDocument: TypedDocumentNode<
    ConversationStreamSubscriptionData,
    ConversationStreamSubscriptionVariables
  >;
}

/** @description The header chat surface injected into GlobalProviders' ChatProvider. @public */
export interface UseHeaderChatControllerResult {
  readonly composer: ChatComposerControls;
  readonly composerDisabled: boolean;
  /** Conversations switcher for the header ChatDialog (list/restore/rename/delete/new). */
  readonly conversationSidebar: ChatConversationSidebarProps;
  readonly messages: ChatMessage[];
  readonly onSendMessage: (message: string) => void;
  /** New chat: reset the header thread to a fresh conversation. */
  readonly onStartNewChat: () => void;
}

/**
 * @description Builds the streaming chat surface for the GLOBAL HEADER ChatDialog
 * — the header counterpart of the home route (_index.tsx). Fetches discovery
 * options from `/resources/chat-options` (route-independent, since the header
 * mounts everywhere), drives the SAME persisted toolbar atom the home route uses
 * (so selections follow the user across both surfaces) reconciled against the
 * fetched options + backend capabilities, and runs its OWN {@link useAgenticChatTurn}
 * so the header conversation is separate from the home thread. When `enabled` is
 * false (logged out) it stays idle and hosts fall back to the legacy provider.
 * Shared by both apps; the host injects its ws client + subscription document +
 * toolbar seeds + optional discovery cache via {@link UseHeaderChatControllerOptions}.
 * @public
 */
export function useHeaderChatController(
  config: UseHeaderChatControllerOptions,
): UseHeaderChatControllerResult {
  const {
    attachmentsEnabled,
    contextSources,
    enabled,
    optionsCache,
    personasFallback,
    streamClient,
    streamDocument,
  } = config;

  // Hooks
  const optionsFetcher = useFetcher<ChatOptionsResponse>();
  // Seed from the client-side discovery cache (module-scope + sessionStorage) so
  // a warm mount / same-session navigation reuses the last good result and skips
  // the `/resources/chat-options` probe while it is fresh. `null` when absent or
  // expired (or when the host provides no cache), in which case the effect below
  // fetches.
  const [cachedOptions] = React.useState<ChatOptionsResponse | null>(
    () => optionsCache?.read() ?? null,
  );
  const turn = useAgenticChatTurn({ streamClient, streamDocument });
  const attachments = useComposerAttachments();
  const conversationList = useConversationList({ enabled });
  const [toolbarState, setToolbarState] = useAtom(chatToolbarStateAtom);
  const showContextMeter = useAtomValue(chatContextMeterAtom);
  // Dedupes the "new conversation created" refresh to one per conversation id.
  const refreshedForIdRef = React.useRef<string | null>(null);
  // Elevated permission modes decay to the safe default once per browser session.
  useSessionPermissionDecay();

  // Setup
  // Prefer a live fetch, then the fresh client cache, then empty.
  const options = optionsFetcher.data ?? cachedOptions ?? EMPTY_CHAT_OPTIONS;
  const agentRuntimes = options.agentRuntimes;
  const models = options.models;
  const repositories = options.repositories;
  const personas =
    options.personas.length > 0 ? options.personas : personasFallback;

  const effectiveToolbar = React.useMemo(
    () =>
      reconcileChatToolbarState(toolbarState, {
        agentRuntimes,
        models,
        personas,
        repositories,
      }),
    [agentRuntimes, models, personas, repositories, toolbarState],
  );

  const mode = effectiveToolbar.mode;
  const modelId = effectiveToolbar.modelId;
  const permissionMode = effectiveToolbar.permissionMode;
  const persist = effectiveToolbar.persist;
  const personaId = effectiveToolbar.personaId;
  const reasoning = effectiveToolbar.reasoning;
  const rememberPermissionMode = effectiveToolbar.rememberPermissionMode;
  const repositoryIds = effectiveToolbar.repositoryIds;
  const serviceTier = effectiveToolbar.serviceTier;

  const decodedOption = modelId ? decodeChatOption(modelId) : null;
  const capabilities = capabilitiesForChatOption(
    decodedOption,
    decodedOption != null ? agentRuntimes[decodedOption.backend] : undefined,
  );

  // Same gate as the home composer: the runtime's `imageInput`, and on a local
  // endpoint the selected model's own flag (a vision-capable local model).
  const acceptsImages = acceptsImageInput({ agentRuntimes, decodedOption, modelId, models }); // prettier-ignore

  // Last-used-wins write path for the capability-gated controls (see
  // writeChatToolbarBackendPref): per-backend entry AND global fallback.
  const backendKey = decodedOption?.backend;

  const modelGroups = React.useMemo(() => buildModelGroups(models), [models]);
  const checkouts = React.useMemo(
    () => toCheckoutOptions(repositories),
    [repositories],
  );

  // Handlers
  const setMode = (mode: ChatComposerModeValue): void => {
    return setToolbarState((previous) => ({ ...previous, mode }));
  };
  const setModelId = (modelId: string): void => {
    return setToolbarState((previous) => ({ ...previous, modelId }));
  };
  const setPersist = (persist: boolean): void => {
    return setToolbarState((previous) => ({ ...previous, persist }));
  };
  const setRememberPermissionMode = (remember: boolean): void => {
    return setToolbarState((previous) => ({
      ...previous,
      rememberPermissionMode: remember,
    }));
  };
  const setPersonaId = (personaId: string): void => {
    return setToolbarState((previous) => ({ ...previous, personaId }));
  };
  const setRepositoryId = (repositoryId: string): void => {
    return setToolbarState((previous) => ({
      ...previous,
      repositoryIds: [repositoryId],
    }));
  };
  const setRepositoryIds = (repositoryIds: readonly string[]): void => {
    return setToolbarState((previous) => ({ ...previous, repositoryIds }));
  };

  const setPermissionMode = (permissionMode: ChatPermissionModeValue): void => {
    return setToolbarState((previous) =>
      writeChatToolbarBackendPref(previous, backendKey, { permissionMode }),
    );
  };
  const setReasoning = (reasoning: ChatReasoningLevelValue): void => {
    return setToolbarState((previous) =>
      writeChatToolbarBackendPref(previous, backendKey, { reasoning }),
    );
  };
  const setServiceTier = (serviceTier: ChatServiceTierValue): void => {
    return setToolbarState((previous) =>
      writeChatToolbarBackendPref(previous, backendKey, { serviceTier }),
    );
  };

  const onSendMessage = (message: string): void => {
    const trimmed = message.trim();
    const decoded = modelId ? decodeChatOption(modelId) : null;
    if (!trimmed || !decoded) {
      return;
    }

    const submitCapabilities = capabilitiesForChatOption(
      decoded,
      agentRuntimes[decoded.backend],
    );
    if (submitCapabilities.requiresRepository && repositoryIds.length === 0) {
      turn.setError('Select a repository to run the agent in.');
      return;
    }

    const attachmentBlocker = getAttachmentSendBlocker({
      acceptsImages,
      attachmentIds: attachments.attachmentIds,
      hasUploading: attachments.hasUploading,
    });
    if (attachmentBlocker !== undefined) {
      turn.setError(attachmentBlocker);
      return;
    }

    turn.setError(null);

    const fileMentions = parseFileMentions(trimmed).map(
      (mention) => mention.path,
    );

    const fields = buildChatTurnFields({
      decoded,
      fileMentions,
      permissionMode,
      persist,
      personaId,
      reasoning,
      repositoryIds,
      serviceTier,
    });

    const attachmentFields = buildAttachmentFields(attachments.attachmentIds);

    // The chips stay until the server accepts the start, so a rejected turn
    // (unknown id, unsupported model) keeps them to retry without re-attaching.
    turn.submitTurn(
      trimmed,
      { ...fields, ...attachmentFields },
      { onAccepted: attachments.clear },
    );
  };

  const onStartNewChat = (): void => {
    turn.reset();
  };

  // Markup
  const conversationSidebar: ChatConversationSidebarProps = {
    activeConversationId: turn.conversationId,
    conversations: conversationList.conversations,
    isLoading: conversationList.isLoading,
    isLoadingMore: conversationList.isLoadingMore,
    onDelete: conversationList.remove,
    onLoadMore: conversationList.loadMore,
    onNewChat: onStartNewChat,
    onRename: conversationList.rename,
    onRestore: conversationList.restore,
    onSelect: (id: string): void => turn.restore({ conversationId: id }),
    totalCount: conversationList.totalCount,
  };

  // Omitting `onAddFiles` hides attaching altogether (host without the route).
  const attachmentsDisabledReason = getAttachmentsDisabledReason(acceptsImages);
  const enabledAttachmentProps: ChatComposerAttachmentProps = {
    attachments: attachments.entries,
    attachmentsDisabledReason,
    onAddFiles: attachments.addFiles,
    onRemoveAttachment: attachments.remove,
  };
  const attachmentProps = attachmentsEnabled ? enabledAttachmentProps : {};

  const composer: ChatComposerControls = {
    ...attachmentProps,
    canRetry: turn.canRetry,
    capabilities,
    checkouts,
    contextSources,
    isStreaming: turn.isStreaming,
    loadEarlier: turn.loadEarlier,
    mode,
    modelGroups,
    modelId,
    models,
    onCheckoutChange: setRepositoryId,
    onCheckoutsChange: setRepositoryIds,
    onModeChange: setMode,
    onModelChange: setModelId,
    onPermissionModeChange: setPermissionMode,
    onPersistChange: setPersist,
    onPersonaChange: setPersonaId,
    onReasoningChange: setReasoning,
    onRememberPermissionModeChange: setRememberPermissionMode,
    onRespondToPermission: turn.onRespondToPermission,
    onRetry: turn.onRetry,
    onServiceTierChange: setServiceTier,
    onStop: turn.onStop,
    permissionMode,
    persist,
    personaId,
    personas,
    reasoning,
    rememberPermissionMode,
    selectedCheckoutId: repositoryIds[0],
    selectedCheckoutIds: repositoryIds,
    serviceTier,
    sessionUsage: turn.sessionUsage,
    showContextMeter,
  };

  // Life Cycle
  React.useEffect(() => {
    if (!enabled) {
      return;
    }
    // A fresh client cache was seeded — reuse it and skip the probe.
    if (cachedOptions !== null) {
      return;
    }
    if (optionsFetcher.state === 'idle' && optionsFetcher.data === undefined) {
      optionsFetcher.load('/resources/chat-options');
    }
  }, [cachedOptions, enabled, optionsFetcher]);

  // Persist a fetched non-empty result to the host's client cache (when one is
  // provided) so the next warm mount / reload reuses it. Empty results (a failed
  // or genuinely empty scan) are never cached, so a transient failure can't hide
  // a working discovery.
  React.useEffect(() => {
    if (
      optionsFetcher.data !== undefined &&
      optionsFetcher.data.models.length > 0
    ) {
      optionsCache?.write(optionsFetcher.data);
    }
  }, [optionsCache, optionsFetcher.data]);

  // Refresh the switcher list once when a turn creates a NEW persisted
  // conversation (skipped in Private mode + on restore; ref-deduped).
  React.useEffect(() => {
    const id = turn.conversationId;
    if (id == null || id === refreshedForIdRef.current) {
      return;
    }

    const alreadyListed = conversationList.conversations.some(
      (conversation) => conversation.id === id,
    );
    if (persist && !alreadyListed) {
      refreshedForIdRef.current = id;
      conversationList.refresh();
    }
  }, [turn.conversationId, persist]);

  // 🔌 Short Circuit
  return {
    composer,
    composerDisabled: models.length === 0,
    conversationSidebar,
    messages: turn.messages,
    onSendMessage,
    onStartNewChat,
  };
}
