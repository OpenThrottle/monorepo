import { describe, expect, it } from 'vitest';

import { AGENT_NOT_SIGNED_IN_SUFFIX } from '../../data/copy';
import {
  buildChatOptionsResponse,
  toAgentChatOptions,
  toAgentRuntimes,
  toChatModelOptions,
  toDriverEndpointChatOptions,
} from '../chat-discovery-options';

describe('toChatModelOptions', () => {
  it('flattens endpoints × models with provider fallback to host', () => {
    const options = toChatModelOptions({
      endpoints: [
        {
          baseUrl: 'http://localhost:11434/v1',
          host: 'localhost',
          models: ['llama3', 'qwen'],
          provider: 'ollama',
          visionModels: ['qwen'],
        },
        {
          baseUrl: 'http://localhost:1234/v1',
          host: 'localhost',
          models: ['mlx'],
          provider: null,
        },
      ],
    });

    expect(options).toEqual([
      {
        description: 'ollama',
        groupId: 'openai:ollama',
        id: 'http://localhost:11434/v1::llama3',
        imageInput: false,
        label: 'llama3',
      },
      {
        description: 'ollama',
        groupId: 'openai:ollama',
        id: 'http://localhost:11434/v1::qwen',
        imageInput: true,
        label: 'qwen',
      },
      {
        description: 'localhost',
        groupId: 'openai:localhost',
        id: 'http://localhost:1234/v1::mlx',
        imageInput: false,
        label: 'mlx',
      },
    ]);
  });

  it('returns an empty list when nothing is discovered', () => {
    expect(toChatModelOptions({ endpoints: [] })).toEqual([]);
  });

  it('drops embedding-only models, which cannot chat', () => {
    const options = toChatModelOptions({
      endpoints: [
        {
          baseUrl: 'http://localhost:11434/v1',
          host: 'localhost',
          models: ['all-minilm:latest', 'nomic-embed-text', 'llama3'],
          provider: 'ollama',
        },
      ],
    });

    expect(options.map((option) => option.label)).toEqual(['llama3']);
  });
});

describe('toAgentChatOptions', () => {
  it('emits one option per model for chat-capable drivers, keyed backend|model', () => {
    const options = toAgentChatOptions({
      agents: [
        {
          chatCapable: true,
          driver: 'cursor',
          enabled: true,
          label: 'cursor-agent',
          models: ['auto', 'gpt-5.2'],
          supportsCustomBaseUrl: false,
        },
      ],
    });

    expect(options).toEqual([
      {
        description: 'cursor-agent',
        favorite: false,
        groupId: 'cursor',
        id: 'cursor|auto',
        label: 'auto',
        subLabel: 'cursor-agent',
      },
      {
        description: 'cursor-agent',
        favorite: false,
        groupId: 'cursor',
        id: 'cursor|gpt-5.2',
        label: 'gpt-5.2',
        subLabel: 'cursor-agent',
      },
    ]);
  });

  it('prefers modelOptions: drops disabled models, flags favorites, and orders favorites first', () => {
    const options = toAgentChatOptions({
      agents: [
        {
          chatCapable: true,
          driver: 'cursor',
          enabled: true,
          label: 'cursor-agent',
          modelOptions: [
            { enabled: true, favorite: false, model: 'auto' },
            { enabled: false, favorite: false, model: 'disabled-one' },
            { enabled: true, favorite: true, model: 'gpt-5.2' },
          ],
          models: ['auto', 'disabled-one', 'gpt-5.2'],
          supportsCustomBaseUrl: false,
        },
      ],
    });

    // disabled-one is dropped; the favorite (gpt-5.2) leads.
    expect(options).toEqual([
      {
        description: 'cursor-agent',
        favorite: true,
        groupId: 'cursor',
        id: 'cursor|gpt-5.2',
        label: 'gpt-5.2',
        subLabel: 'cursor-agent',
      },
      {
        description: 'cursor-agent',
        favorite: false,
        groupId: 'cursor',
        id: 'cursor|auto',
        label: 'auto',
        subLabel: 'cursor-agent',
      },
    ]);
  });

  it('offers nothing for a driver whose every model is disabled', () => {
    const options = toAgentChatOptions({
      agents: [
        {
          chatCapable: true,
          driver: 'cursor',
          enabled: true,
          label: 'cursor-agent',
          modelOptions: [{ enabled: false, favorite: false, model: 'auto' }],
          models: ['auto'],
          supportsCustomBaseUrl: false,
        },
      ],
    });

    expect(options).toEqual([]);
  });

  it('falls back to a bare-backend option when a driver lists no models', () => {
    const options = toAgentChatOptions({
      agents: [
        {
          chatCapable: true,
          driver: 'claude',
          enabled: true,
          label: 'claude-code',
          models: [],
          supportsCustomBaseUrl: false,
        },
      ],
    });

    expect(options).toEqual([
      {
        description: 'claude-code',
        groupId: 'claude',
        id: 'claude',
        label: 'claude-code',
        subLabel: 'claude-code',
      },
    ]);
  });

  it('omits plan-run-only (non-chat-capable) drivers', () => {
    const options = toAgentChatOptions({
      agents: [
        {
          chatCapable: false,
          driver: 'future-plan-run-driver',
          enabled: true,
          label: 'future-plan-run-driver',
          models: [],
          supportsCustomBaseUrl: false,
        },
        {
          chatCapable: false,
          driver: 'another-plan-run-driver',
          enabled: true,
          label: 'another-plan-run-driver',
          models: ['some-model'],
          supportsCustomBaseUrl: false,
        },
      ],
    });

    expect(options).toEqual([]);
  });

  it('omits agents the user has disabled (and their models transitively)', () => {
    const options = toAgentChatOptions({
      agents: [
        {
          chatCapable: true,
          driver: 'cursor',
          enabled: false,
          label: 'cursor-agent',
          models: ['auto', 'gpt-5.2'],
          supportsCustomBaseUrl: false,
        },
        {
          chatCapable: true,
          driver: 'opencode',
          enabled: true,
          label: 'opencode',
          models: ['big-pickle'],
          supportsCustomBaseUrl: true,
        },
      ],
    });

    expect(options.map((option) => option.groupId)).toEqual(['opencode']);
  });
});

describe('toDriverEndpointChatOptions', () => {
  const agents = {
    agents: [
      {
        chatCapable: true,
        driver: 'opencode',
        enabled: true,
        label: 'opencode',
        models: ['opencode/big-pickle'],
        supportsCustomBaseUrl: true,
      },
      {
        chatCapable: true,
        driver: 'claude',
        enabled: true,
        label: 'claude-code',
        models: [],
        supportsCustomBaseUrl: false,
      },
    ],
  };

  it('joins base-URL-capable drivers with discovered endpoints × models', () => {
    const options = toDriverEndpointChatOptions(agents, {
      endpoints: [
        {
          baseUrl: 'http://localhost:11434/v1',
          host: 'localhost',
          models: ['llama3', 'qwen'],
          provider: 'ollama',
          visionModels: ['qwen'],
        },
      ],
    });

    expect(options).toEqual([
      {
        description: 'opencode · ollama (local)',
        groupId: 'opencode',
        id: 'opencode|http://localhost:11434/v1::llama3',
        imageInput: false,
        label: 'llama3',
        subLabel: 'opencode',
      },
      {
        description: 'opencode · ollama (local)',
        groupId: 'opencode',
        id: 'opencode|http://localhost:11434/v1::qwen',
        imageInput: true,
        label: 'qwen',
        subLabel: 'opencode',
      },
    ]);
  });

  it('drops embedding-only models from the join', () => {
    const options = toDriverEndpointChatOptions(agents, {
      endpoints: [
        {
          baseUrl: 'http://localhost:11434/v1',
          host: 'localhost',
          models: ['mxbai-embed-large', 'llama3'],
          provider: 'ollama',
        },
      ],
    });

    expect(options.map((option) => option.label)).toEqual(['llama3']);
  });

  it('flags a host.docker.internal endpoint as possibly unreachable', () => {
    const [option] = toDriverEndpointChatOptions(agents, {
      endpoints: [
        {
          baseUrl: 'http://host.docker.internal:11434/v1',
          host: 'host.docker.internal',
          models: ['llama3'],
          provider: 'ollama',
        },
      ],
    });

    expect(option?.description).toContain('may be unreachable outside Docker');
  });

  it('omits non-base-URL-capable drivers (claude/cursor) from the join', () => {
    const options = toDriverEndpointChatOptions(
      {
        agents: [
          {
            chatCapable: true,
            driver: 'claude',
            enabled: true,
            label: 'claude-code',
            models: [],
            supportsCustomBaseUrl: false,
          },
        ],
      },
      {
        endpoints: [
          {
            baseUrl: 'http://localhost:11434/v1',
            host: 'localhost',
            models: ['llama3'],
            provider: 'ollama',
          },
        ],
      },
    );

    expect(options).toEqual([]);
  });

  it('omits a disabled driver from the endpoint join', () => {
    const options = toDriverEndpointChatOptions(
      {
        agents: [
          {
            chatCapable: true,
            driver: 'opencode',
            enabled: false,
            label: 'opencode',
            models: ['big-pickle'],
            supportsCustomBaseUrl: true,
          },
        ],
      },
      {
        endpoints: [
          {
            baseUrl: 'http://localhost:11434/v1',
            host: 'localhost',
            models: ['llama3'],
            provider: 'ollama',
          },
        ],
      },
    );

    expect(options).toEqual([]);
  });
});

describe('toAgentChatOptions auth state', () => {
  const base = {
    chatCapable: true,
    driver: 'cursor',
    label: 'cursor-agent',
  };

  it('appends the not-signed-in suffix to the sub-label of an unauthenticated agent', () => {
    const options = toAgentChatOptions({
      agents: [
        {
          ...base,
          authState: { status: 'unauthenticated' },
          models: ['auto'],
        },
      ],
    });

    expect(options[0]?.subLabel).toBe(
      `cursor-agent · ${AGENT_NOT_SIGNED_IN_SUFFIX}`,
    );
  });

  it('applies the suffix to the bare-backend fallback too', () => {
    const options = toAgentChatOptions({
      agents: [{ ...base, authState: { status: 'unauthenticated' } }],
    });

    expect(options[0]?.subLabel).toBe(
      `cursor-agent · ${AGENT_NOT_SIGNED_IN_SUFFIX}`,
    );
  });

  it('leaves the sub-label alone for authenticated or unknown agents', () => {
    const options = toAgentChatOptions({
      agents: [
        { ...base, authState: { status: 'authenticated' }, models: ['a'] },
        { ...base, driver: 'claude', models: ['b'] },
      ],
    });

    expect(options.map((option) => option.subLabel)).toEqual([
      'cursor-agent',
      'cursor-agent',
    ]);
  });
});

describe('toAgentRuntimes', () => {
  it('projects approvals, edit approvals and auth status per backend', () => {
    const runtimes = toAgentRuntimes({
      agents: [
        {
          authState: { status: 'authenticated' },
          capabilities: {
            approvals: true,
            editApprovals: false,
            imageInput: true,
          },
          chatCapable: true,
          driver: 'cursor',
          label: 'cursor-agent',
        },
      ],
    });

    expect(runtimes).toEqual({
      cursor: {
        approvals: true,
        authStatus: 'authenticated',
        editApprovals: false,
        imageInput: true,
      },
    });
  });

  it('defaults missing fields to no approvals and an unknown auth status', () => {
    const runtimes = toAgentRuntimes({
      agents: [{ chatCapable: true, driver: 'claude', label: 'Claude' }],
    });

    expect(runtimes).toEqual({
      claude: {
        approvals: false,
        authStatus: 'unknown',
        editApprovals: false,
        imageInput: false,
      },
    });
  });
});

describe('buildChatOptionsResponse', () => {
  it('spreads agent models after local models and passes runtimes through', async () => {
    const runtimes = {
      cursor: {
        approvals: true,
        authStatus: 'unknown',
        editApprovals: false,
        imageInput: false,
      },
    };
    const response = await buildChatOptionsResponse({
      loadAgentClis: async () => ({
        models: [{ id: 'cursor', label: 'Cursor' }],
        runtimes,
      }),
      loadDiscoveredModels: async () => [{ id: 'a::m', label: 'm' }],
      loadPersonas: async () => [],
      loadRepositories: async () => [],
    });

    expect(response.agentRuntimes).toEqual(runtimes);
    expect(response.models.map((model) => model.id)).toEqual([
      'a::m',
      'cursor',
    ]);
  });
});
