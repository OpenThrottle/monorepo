import type { ChatModelOption } from '@openthrottle/react-router-chat';

import type { ChatAgentRuntime } from '../types';
import type { DecodedChatOption } from './chat-model-option';

/** @description Input to {@link acceptsImageInput}. @public */
export interface AcceptsImageInputOptions {
  readonly agentRuntimes: Readonly<Record<string, ChatAgentRuntime>>;
  readonly decodedOption: DecodedChatOption | null;
  readonly modelId: string | undefined;
  readonly models: readonly ChatModelOption[];
}

/**
 * @description Whether the selected composer option takes image attachments.
 * One rule for the home composer and the header chat dialog, mirroring the
 * server's gate:
 *
 * - A CLI at its own provider: the backend's runtime reports `imageInput`.
 * - The openai HTTP backend on a local endpoint: the selected model is itself
 *   vision-capable.
 * - A CLI pointed at a local endpoint (codex `--oss`, opencode's custom
 *   provider): both, since the CLI forwards the image to that endpoint's model.
 *
 * @public
 */
export const acceptsImageInput = (
  options: AcceptsImageInputOptions,
): boolean => {
  const { agentRuntimes, decodedOption, modelId, models } = options;
  if (decodedOption === null) {
    return false;
  }
  const runtimeAccepts = agentRuntimes[decodedOption.backend]?.imageInput === true; // prettier-ignore
  if (decodedOption.baseUrl === undefined) {
    return runtimeAccepts;
  }

  const modelAccepts = models.find((model) => model.id === modelId)?.imageInput === true; // prettier-ignore
  const isHttpBackend = decodedOption.backend === 'openai';

  return modelAccepts && (isHttpBackend || runtimeAccepts);
};
