import type { ChatOptionsResponse } from '../utils/chat-discovery-options';

/**
 * @description The empty discovery result used until `/resources/chat-options` (or the
 * client cache) provides one. A stable reference, so the option lists derived
 * from it keep their identity across renders.
 */
export const EMPTY_CHAT_OPTIONS: ChatOptionsResponse = {
  agentRuntimes: {},
  models: [],
  personas: [],
  repositories: [],
};
