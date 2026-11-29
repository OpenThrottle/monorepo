// 🧩 React Components
export * from './components/ClaudeIcon';
export * from './components/CursorIcon';
export * from './components/GrokIcon';
export * from './components/OpenAiIcon';
export * from './components/OpenCodeIcon';
export * from './components/ProviderLetterIcon';
export * from './components/svg-base';

// ⚙️ Configuration
export * from './config/chat-capabilities';
export * from './config/chat-session-permission-decay';

// 📦 Data / Atoms
export * from './data/atom.chat-context-meter';
export * from './data/atom.chat-drafts';
export * from './data/atom.chat-toolbar';
export * from './data/chat-context-meter-state';
export * from './data/chat-drafts-state';
export * from './data/chat-toolbar-seeds';
export * from './data/chat-toolbar-state';
export { CHAT_ATTACHMENT_COPY } from './data/copy';

// 🪝 React Hooks
export * from './hooks/useChatDraft';
export * from './hooks/useComposerAttachments';
export * from './hooks/useHeaderChatController';
/**
 * @description Pre-split public names for the header chat controller's input and result.
 * @public
 */
export type {
  UseHeaderChatControllerResult as HeaderChatSurface,
  UseHeaderChatControllerOptions as UseHeaderChatControllerConfig,
} from './hooks/useHeaderChatController';
export * from './hooks/useSessionPermissionDecay';

// 🧾 Types
export * from './types';

// 🛠️ Utilities
export * from './utils/acceptsImageInput';
export * from './utils/attachment-send';
export * from './utils/buildChatTurnFields';
export * from './utils/chat-discovery-options';
export * from './utils/chat-drafts';
export * from './utils/chat-model-option';
export * from './utils/chat-options-revalidation';
export * from './utils/decayElevatedPermissionModes';
export * from './utils/normalizeChatDraftsState';
export * from './utils/normalizeChatToolbarState';
export * from './utils/reconcileChatToolbarState';
export * from './utils/resolveProviderIcon';
export * from './utils/writeChatToolbarBackendPref';
