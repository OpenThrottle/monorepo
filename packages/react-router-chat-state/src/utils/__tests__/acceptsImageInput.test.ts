import { describe, expect, test } from 'vitest';

import { acceptsImageInput } from '../acceptsImageInput';
import { decodeChatOption } from '../chat-model-option';

const runtime = (imageInput: boolean) => {
  return {
    approvals: false,
    authStatus: 'authenticated',
    editApprovals: false,
    imageInput,
  };
};

const localId = 'http://localhost:11434/v1::llava';
const codexLocalId = 'codex|http://localhost:11434/v1::llava';

describe('acceptsImageInput', () => {
  test('is false with no decoded option', () => {
    expect(
      acceptsImageInput({
        agentRuntimes: {},
        decodedOption: null,
        modelId: undefined,
        models: [],
      }),
    ).toBe(false);
  });

  describe('when a CLI runs at its own provider', () => {
    const decodedOption = decodeChatOption('codex|gpt-5');

    test('follows the runtime imageInput', () => {
      const options = {
        decodedOption,
        modelId: 'codex|gpt-5',
        models: [{ id: 'codex|gpt-5', label: 'gpt-5' }],
      };

      expect(
        acceptsImageInput({
          ...options,
          agentRuntimes: { codex: runtime(true) },
        }),
      ).toBe(true);
      expect(
        acceptsImageInput({
          ...options,
          agentRuntimes: { codex: runtime(false) },
        }),
      ).toBe(false);
    });
  });

  describe('when the openai backend targets a local endpoint', () => {
    const decodedOption = decodeChatOption(localId);

    test('is true for a vision-capable model', () => {
      expect(
        acceptsImageInput({
          agentRuntimes: {},
          decodedOption,
          modelId: localId,
          models: [{ id: localId, imageInput: true, label: 'llava' }],
        }),
      ).toBe(true);
    });

    test('is false for a text-only model', () => {
      expect(
        acceptsImageInput({
          agentRuntimes: {},
          decodedOption,
          modelId: localId,
          models: [{ id: localId, label: 'llama3' }],
        }),
      ).toBe(false);
    });
  });

  describe('when a CLI is pointed at a local endpoint', () => {
    const decodedOption = decodeChatOption(codexLocalId);

    test('is true when the runtime and the model both accept images', () => {
      expect(
        acceptsImageInput({
          agentRuntimes: { codex: runtime(true) },
          decodedOption,
          modelId: codexLocalId,
          models: [{ id: codexLocalId, imageInput: true, label: 'llava' }],
        }),
      ).toBe(true);
    });

    test('is false for a text-only model even when the runtime accepts images', () => {
      expect(
        acceptsImageInput({
          agentRuntimes: { codex: runtime(true) },
          decodedOption,
          modelId: codexLocalId,
          models: [{ id: codexLocalId, imageInput: false, label: 'llama3' }],
        }),
      ).toBe(false);
    });

    test('is false for a vision model when the CLI takes no images', () => {
      expect(
        acceptsImageInput({
          agentRuntimes: { grok: runtime(false) },
          decodedOption: decodeChatOption(
            'grok|http://localhost:11434/v1::llava',
          ),
          modelId: 'grok|http://localhost:11434/v1::llava',
          models: [
            {
              id: 'grok|http://localhost:11434/v1::llava',
              imageInput: true,
              label: 'llava',
            },
          ],
        }),
      ).toBe(false);
    });
  });
});
