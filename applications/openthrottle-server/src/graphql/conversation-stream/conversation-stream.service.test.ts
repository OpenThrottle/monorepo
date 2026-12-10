import { createMock } from '@golevelup/ts-vitest';
import type { PubSubEngine } from '@openthrottle/nestjs-graphql';
import type { LoggerService } from '@openthrottle/nestjs-modules';
import type {
  AgentConversationMessagesRepository,
  AgentConversationsRepository,
  AgentTokenUsageRepository,
} from '@openthrottle/nestjs-repositories-server';
import type {
  AgentConversationMessagesRepositoryMock,
  AgentConversationsRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import {
  agentConversationMessagesFactory,
  agentConversationsFactory,
  createAgentConversationMessagesRepositoryMock,
  createAgentConversationsRepositoryMock,
  createAgentTokenUsageRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import { sleep } from '@openthrottle/nodejs-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AgentAccountStampingService } from '../../services/agent-account-stamping/agent-account-stamping.service.ts';
import { USER_MESSAGE_CHUNK_KIND } from './conversation-stream.constants.ts';
import { ConversationStreamService } from './conversation-stream.service.ts';
import type { StartConversationStreamRun } from './conversation-stream.types.ts';

const {
  claudeStreamMock,
  createCursorAgentSessionMock,
  cursorStreamMock,
  openAiStreamMock,
  opencodeStreamMock,
} = vi.hoisted(() => ({
  claudeStreamMock: vi.fn(),
  createCursorAgentSessionMock: vi.fn(),
  cursorStreamMock: vi.fn(),
  openAiStreamMock: vi.fn(),
  opencodeStreamMock: vi.fn(),
}));

vi.mock(
  '@openthrottle/agentic-conversation-backend',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('@openthrottle/agentic-conversation-backend')
      >();
    return {
      ...actual,
      // The service routes via the CONVERSATION_CLI_BACKENDS registry, so the
      // mocked streams must be swapped INTO the registry (not just the individual
      // exports) for routing to reach them. cursor/codex/grok stay real (unused
      // here); openai is the default path (openAiConversationBackend, below).
      CONVERSATION_CLI_BACKENDS: {
        ...actual.CONVERSATION_CLI_BACKENDS,
        claude: { stream: claudeStreamMock },
        cursor: { stream: cursorStreamMock },
        opencode: { stream: opencodeStreamMock },
      },
      claudeConversationBackend: { stream: claudeStreamMock },
      // The service mints the cursor session itself (create-chat) before spawning
      // the cursor stream, so this is stubbed to avoid a real child process.
      createCursorAgentSession: createCursorAgentSessionMock,
      openAiConversationBackend: { stream: openAiStreamMock },
      opencodeConversationBackend: { stream: opencodeStreamMock },
    };
  },
);

/** @description Build a fake backend stream yielding the given text deltas + a terminal done. */
async function* fakeStream(
  deltas: ReadonlyArray<string>,
): AsyncGenerator<{ delta: string; done: boolean; kind: string }> {
  for (const delta of deltas) {
    yield { delta, done: false, kind: 'text' };
  }
  yield { delta: '', done: true, kind: 'text' };
}

const baseRun: StartConversationStreamRun = {
  additionalDirectories: [],
  assistantMessageId: 'assistant-msg-1',
  attachments: [],
  backend: 'openai',
  baseUrl: 'http://localhost:11434/v1',
  conversationId: 'conv-1',
  cwd: null,
  fileMentions: [],
  mcpEnv: null,
  mcpServers: null,
  messages: [{ content: 'hi', role: 'user' }],
  model: 'llama3',
  permissionMode: null,
  persist: true,
  provider: 'ollama',
  reasoning: null,
  resumeSession: false,
  serviceTier: null,
  sessionId: null,
  systemPrompt: null,
  userId: 'user-1',
  userMessage: null,
};

function buildService(): {
  conversations: AgentConversationsRepositoryMock;
  messages: AgentConversationMessagesRepositoryMock;
  publish: ReturnType<typeof vi.fn>;
  recordTurnUsage: ReturnType<typeof vi.fn>;
  service: ConversationStreamService;
  stampForRun: ReturnType<typeof vi.fn>;
} {
  const conversation = agentConversationsFactory.build({ id: 'conv-1' });
  const conversations = createAgentConversationsRepositoryMock();
  conversations.updateMetadata.mockResolvedValue(conversation);
  conversations.updateModelSnapshot.mockResolvedValue(conversation);
  const messages = createAgentConversationMessagesRepositoryMock();
  messages.appendMessages.mockResolvedValue([]);
  const tokenUsage = createAgentTokenUsageRepositoryMock();
  const recordTurnUsage = tokenUsage.recordTurnUsage;
  const stampForRun = vi.fn().mockResolvedValue('account-1');
  const accountStamping = createMock<AgentAccountStampingService>({
    stampForRun,
  });
  const publish = vi.fn().mockResolvedValue(undefined);
  // A live iterator that ends immediately, so subscribe() yields only its
  // replay buffer in these tests.
  const asyncIterableIterator = vi.fn(() => ({
    next: () => Promise.resolve({ done: true as const, value: undefined }),
    return: () => Promise.resolve({ done: true as const, value: undefined }),
  }));
  const service = new ConversationStreamService(
    createMock<AgentConversationsRepository>(conversations),
    createMock<LoggerService>(),
    createMock<AgentConversationMessagesRepository>(messages),
    createMock<AgentTokenUsageRepository>(tokenUsage),
    accountStamping,
    createMock<PubSubEngine>({
      asyncIterableIterator,
      publish,
      subscribe: vi.fn(),
      unsubscribe: vi.fn(),
    }),
  );
  return {
    conversations,
    messages,
    publish,
    recordTurnUsage,
    service,
    stampForRun,
  };
}

beforeEach(() => {
  // Default this suite to the CLI chat path. vitest.config spreads loadEnv into
  // test.env, so .env.default's OPENTHROTTLE_CHAT_ACP_BACKENDS=all would otherwise
  // skip the cursor create-chat mint under ACP routing (and a shell override
  // cannot win — the file value is injected into test.env, not inherited).
  vi.stubEnv('OPENTHROTTLE_CHAT_ACP_BACKENDS', '');
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  delete process.env.OPENTHROTTLE_CHAT_IDLE_TIMEOUT_MS;
});

describe('ConversationStreamService', () => {
  it('publishes each delta then a terminal done chunk and persists the assistant message', async () => {
    openAiStreamMock.mockReturnValue(fakeStream(['Hel', 'lo']));
    const { conversations, messages, publish, service } = buildService();

    await service.runStream(baseRun);

    const published = publish.mock.calls.map(
      ([, payload]) => payload.conversationStreamChunkAdded,
    );
    expect(published).toEqual([
      expect.objectContaining({ delta: 'Hel', done: false, sortOrder: 0 }),
      expect.objectContaining({ delta: 'lo', done: false, sortOrder: 1 }),
      expect.objectContaining({
        delta: '',
        done: true,
        error: null,
        sortOrder: 2,
      }),
    ]);
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      {
        content: 'Hello',
        id: 'assistant-msg-1',
        role: 'assistant',
        toolMetadata: null,
      },
    ]);
    expect(conversations.updateModelSnapshot).toHaveBeenCalledWith('conv-1', {
      modelName: 'llama3',
      modelProvider: 'ollama',
    });
  });

  it('publishes the persisted prompt as the first chunk, keeping it out of the reply', async () => {
    openAiStreamMock.mockReturnValue(fakeStream(['Hi']));
    const { messages, publish, service } = buildService();

    await service.runStream({
      ...baseRun,
      userMessage: { content: 'hi', id: 'user-msg-1' },
    });

    const published = publish.mock.calls.map(
      ([, payload]) => payload.conversationStreamChunkAdded,
    );
    expect(published[0]).toEqual(
      expect.objectContaining({
        delta: 'hi',
        kind: USER_MESSAGE_CHUNK_KIND,
        messageId: 'assistant-msg-1',
        metadataJson: JSON.stringify({ userMessageId: 'user-msg-1' }),
        sortOrder: 0,
      }),
    );
    expect(published[1]).toEqual(
      expect.objectContaining({ delta: 'Hi', kind: 'text', sortOrder: 1 }),
    );
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      expect.objectContaining({ content: 'Hi', role: 'assistant' }),
    ]);
  });

  it('persists non-text events (thinking/tool) to the assistant message tool_metadata', async () => {
    async function* mixed(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield { delta: 'reasoning…', done: false, kind: 'thinking' };
      yield {
        delta: '',
        done: false,
        kind: 'tool_call',
        metadata: { callId: 'c1' },
      };
      yield { delta: 'Answer', done: false, kind: 'text' };
      yield { delta: '', done: true, kind: 'text' };
    }
    openAiStreamMock.mockReturnValue(mixed());
    const { messages, service } = buildService();

    await service.runStream(baseRun);

    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      expect.objectContaining({
        content: 'Answer',
        toolMetadata: {
          events: [
            { delta: 'reasoning…', kind: 'thinking', metadata: null },
            { delta: '', kind: 'tool_call', metadata: { callId: 'c1' } },
            { delta: '', kind: 'text', metadata: { bodyOffset: 0 } },
          ],
        },
      }),
    ]);
  });

  it('separates text segments split by a tool call and marks where each starts', async () => {
    // Shape of the cursor probe turn: narration, a tool call, more narration,
    // a second tool call, then the final answer — each ending mid-line.
    async function* interleaved(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield {
        delta: 'Issuing all five probe calls',
        done: false,
        kind: 'text',
      };
      yield { delta: ' in parallel now.', done: false, kind: 'text' };
      yield {
        delta: '',
        done: false,
        kind: 'tool_call',
        metadata: { callId: 'c1' },
      };
      yield {
        delta: 'Retrying the rejected shells.',
        done: false,
        kind: 'text',
      };
      yield {
        delta: '',
        done: false,
        kind: 'tool_result',
        metadata: { callId: 'c1' },
      };
      yield {
        delta: '1. **shell `pwd`:** rejected',
        done: false,
        kind: 'text',
      };
      yield { delta: '', done: true, kind: 'text' };
    }
    openAiStreamMock.mockReturnValue(interleaved());
    const { messages, publish, service } = buildService();

    await service.runStream(baseRun);

    const body = [
      'Issuing all five probe calls in parallel now.',
      'Retrying the rejected shells.',
      '1. **shell `pwd`:** rejected',
    ].join('\n\n');
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      expect.objectContaining({
        content: body,
        toolMetadata: {
          events: [
            { delta: '', kind: 'text', metadata: { bodyOffset: 0 } },
            { delta: '', kind: 'tool_call', metadata: { callId: 'c1' } },
            { delta: '', kind: 'text', metadata: { bodyOffset: 45 } },
            { delta: '', kind: 'tool_result', metadata: { callId: 'c1' } },
            { delta: '', kind: 'text', metadata: { bodyOffset: 76 } },
          ],
        },
      }),
    ]);
    // Each marker sits on the paragraph break that opens its segment.
    expect(body.indexOf('\n\nRetrying')).toBe(45);
    expect(body.indexOf('\n\n1. **shell')).toBe(76);

    // Live deltas carry the same breaks, so live text IS the persisted body.
    const liveText = publish.mock.calls
      .map(([, payload]) => payload.conversationStreamChunkAdded)
      .filter((chunk) => chunk.kind === 'text' && !chunk.done)
      .map((chunk) => chunk.delta)
      .join('');
    expect(liveText).toBe(body);
  });

  it('forwards terminal usage metadata (claude/cursor) as a usage chunk and persists it', async () => {
    async function* claudeWithUsage(): AsyncGenerator<{
      delta: string;
      done: boolean;
      error?: string | null;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield { delta: 'Hello', done: false, kind: 'text' };
      yield {
        delta: '',
        done: true,
        error: null,
        kind: 'usage',
        metadata: {
          result: 'Hello',
          totalCostUsd: 0.04,
          usage: { input_tokens: 1200, output_tokens: 340 },
        },
      };
    }
    claudeStreamMock.mockImplementation(claudeWithUsage);
    const { messages, publish, recordTurnUsage, service, stampForRun } =
      buildService();

    await service.runStream({
      ...baseRun,
      backend: 'claude',
      cwd: '/repo',
      model: 'claude-opus-4-8',
      provider: 'claude',
    });

    const published = publish.mock.calls.map(
      ([, payload]) => payload.conversationStreamChunkAdded,
    );
    // text delta, then the forwarded usage chunk, then the terminal done chunk.
    expect(published).toEqual([
      expect.objectContaining({ delta: 'Hello', done: false, sortOrder: 0 }),
      expect.objectContaining({
        done: false,
        kind: 'usage',
        metadataJson: JSON.stringify({
          result: 'Hello',
          totalCostUsd: 0.04,
          usage: { input_tokens: 1200, output_tokens: 340 },
        }),
        sortOrder: 1,
      }),
      expect.objectContaining({ done: true, error: null, sortOrder: 2 }),
    ]);
    // The usage event is persisted into tool_metadata for reload.
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      expect.objectContaining({
        content: 'Hello',
        toolMetadata: {
          events: [
            { delta: '', kind: 'text', metadata: { bodyOffset: 0 } },
            {
              delta: '',
              kind: 'usage',
              metadata: {
                result: 'Hello',
                totalCostUsd: 0.04,
                usage: { input_tokens: 1200, output_tokens: 340 },
              },
            },
          ],
        },
      }),
    ]);
    // And a durable normalized usage row is written for the turn, stamped
    // with the account the server-env login resolved to.
    expect(stampForRun).toHaveBeenCalledWith('user-1', 'claude', process.env);
    expect(recordTurnUsage).toHaveBeenCalledTimes(1);
    expect(recordTurnUsage).toHaveBeenCalledWith({
      agentAccountId: 'account-1',
      conversationId: 'conv-1',
      messageId: 'assistant-msg-1',
      model: 'claude-opus-4-8',
      provider: 'claude',
      source: 'openthrottle-chat',
      usage: {
        costUsd: 0.04,
        inputTokens: 1200,
        outputTokens: 340,
        totalTokens: 1540,
      },
      userId: 'user-1',
    });
  });

  it('does NOT write a usage row for a Private-mode (persist:false) turn', async () => {
    async function* claudeWithUsage(): AsyncGenerator<{
      delta: string;
      done: boolean;
      error?: string | null;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield { delta: 'Hi', done: false, kind: 'text' };
      yield {
        delta: '',
        done: true,
        error: null,
        kind: 'usage',
        metadata: { usage: { input_tokens: 10, output_tokens: 2 } },
      };
    }
    claudeStreamMock.mockImplementation(claudeWithUsage);
    const { messages, recordTurnUsage, service } = buildService();

    await service.runStream({ ...baseRun, backend: 'claude', persist: false });

    expect(messages.appendMessages).not.toHaveBeenCalled();
    expect(recordTurnUsage).not.toHaveBeenCalled();
  });

  it('sums opencode multiple mid-stream usage chunks into ONE usage row', async () => {
    async function* opencodeWithUsage(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield { delta: 'Wor', done: false, kind: 'text' };
      yield {
        delta: '',
        done: false,
        kind: 'usage',
        metadata: {
          cost: 0.01,
          tokens: { cache: { read: 100, write: 0 }, input: 500, output: 20 },
        },
      };
      yield { delta: 'king', done: false, kind: 'text' };
      yield {
        delta: '',
        done: false,
        kind: 'usage',
        metadata: {
          cost: 0.02,
          tokens: { cache: { read: 40, write: 0 }, input: 300, output: 80 },
        },
      };
      yield { delta: '', done: true, kind: 'text' };
    }
    opencodeStreamMock.mockImplementation(opencodeWithUsage);
    const { recordTurnUsage, service, stampForRun } = buildService();
    // opencode reports no account identity: the row is still written, unattributed.
    stampForRun.mockResolvedValueOnce(null);

    await service.runStream({
      ...baseRun,
      backend: 'opencode',
      model: 'sonnet',
      provider: 'opencode',
    });

    expect(recordTurnUsage).toHaveBeenCalledTimes(1);
    expect(recordTurnUsage).toHaveBeenCalledWith({
      agentAccountId: null,
      conversationId: 'conv-1',
      messageId: 'assistant-msg-1',
      model: 'sonnet',
      provider: 'opencode',
      source: 'openthrottle-chat',
      usage: {
        cacheReadTokens: 140,
        cacheWriteTokens: 0,
        costUsd: expect.closeTo(0.03, 5),
        inputTokens: 800,
        outputTokens: 100,
        // No `tokens.total` (the opencode v2 shape): rebuilt as input + output +
        // cache, the way v1's total counted it.
        totalTokens: 1040,
      },
      userId: 'user-1',
    });
  });

  it('forwards a backend error reported on the terminal chunk', async () => {
    async function* claudeError(): AsyncGenerator<{
      delta: string;
      done: boolean;
      error?: string | null;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield {
        delta: '',
        done: true,
        error: 'model_not_found',
        kind: 'usage',
        metadata: { result: 'model_not_found' },
      };
    }
    claudeStreamMock.mockImplementation(claudeError);
    const { messages, publish, service } = buildService();

    await service.runStream({ ...baseRun, backend: 'claude', cwd: '/repo' });

    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({ done: true, error: 'model_not_found' });
    // The error rides the persisted usage payload, so a reload still shows it.
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      expect.objectContaining({
        toolMetadata: {
          events: [
            {
              delta: '',
              kind: 'usage',
              metadata: {
                error: 'model_not_found',
                result: 'model_not_found',
              },
            },
          ],
        },
      }),
    ]);
  });

  it('publishes a non-retryable usageLimit terminal marker and keeps usage_limit chunks in the transcript events', async () => {
    const usageLimit = {
      rateLimitType: 'five_hour',
      resetsAt: '2027-01-15T08:00:00.000Z',
    };
    async function* claudeLimited(): AsyncGenerator<{
      delta: string;
      done: boolean;
      error?: string | null;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield {
        delta: '',
        done: false,
        kind: 'usage_limit',
        metadata: usageLimit,
      };
      yield {
        delta: '',
        done: true,
        error: 'limit reached',
        kind: 'usage',
        metadata: { apiErrorStatus: 429, usageLimit },
      };
    }
    claudeStreamMock.mockImplementation(claudeLimited);
    const { messages, publish, service } = buildService();

    await service.runStream({ ...baseRun, backend: 'claude', cwd: '/repo' });

    const published = publish.mock.calls.map(
      (call) => call[1].conversationStreamChunkAdded,
    );
    expect(
      published.find((chunk) => chunk.kind === 'usage_limit'),
    ).toMatchObject({ done: false, metadataJson: JSON.stringify(usageLimit) });
    expect(published.at(-1)).toMatchObject({
      done: true,
      error: 'limit reached',
      metadataJson: JSON.stringify({ retryable: false, usageLimit }),
    });
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      expect.objectContaining({
        toolMetadata: {
          events: expect.arrayContaining([
            expect.objectContaining({ kind: 'usage_limit' }),
          ]),
        },
      }),
    ]);
  });

  it('publishes the topic keyed by conversation id with the resolver field name', async () => {
    openAiStreamMock.mockReturnValue(fakeStream(['x']));
    const { publish, service } = buildService();

    await service.runStream(baseRun);

    expect(publish).toHaveBeenCalledWith(
      'conversation:conv-1:stream',
      expect.objectContaining({
        conversationStreamChunkAdded: expect.any(Object),
      }),
    );
  });

  it('emits a terminal error chunk and persists the partial text on stream failure', async () => {
    async function* failing(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
    }> {
      yield { delta: 'partial', done: false, kind: 'text' };
      throw new Error('connection reset');
    }
    openAiStreamMock.mockReturnValue(failing());
    const { messages, publish, service } = buildService();

    await service.runStream(baseRun);

    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({ done: true, error: 'connection reset' });
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      {
        content: 'partial',
        id: 'assistant-msg-1',
        role: 'assistant',
        toolMetadata: null,
      },
    ]);
  });

  it('times out a stalled backend: retryable terminal chunk, partial persisted, controller cleared', async () => {
    vi.useFakeTimers();
    process.env.OPENTHROTTLE_CHAT_IDLE_TIMEOUT_MS = '5000';

    // Yields one chunk, then hangs forever (a wedged backend).
    async function* stalling(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
    }> {
      yield { delta: 'partial', done: false, kind: 'text' };
      await new Promise<never>(() => {});
    }
    openAiStreamMock.mockReturnValue(stalling());
    const { messages, publish, service } = buildService();

    const done = service.runStream(baseRun);
    await vi.advanceTimersByTimeAsync(5000);
    await done;

    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({
      done: true,
      metadataJson: JSON.stringify({ retryable: true, timedOut: true }),
    });
    expect(last.error).toContain('timed out');
    // The partial text is persisted so the turn is not lost.
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      {
        content: 'partial',
        id: 'assistant-msg-1',
        role: 'assistant',
        toolMetadata: null,
      },
    ]);
    // The controller is cleared on completion (nothing left to cancel).
    expect(service.cancel('conv-1')).toBe(false);
  });

  it('surfaces keepalive liveness chunks as live-only phase pings (published, never buffered/persisted, no sortOrder), and they hold off the idle timeout', async () => {
    vi.useFakeTimers();
    process.env.OPENTHROTTLE_CHAT_IDLE_TIMEOUT_MS = '5000';

    // A backend that is ALIVE the whole time but only surfaces keepalive
    // liveness chunks for four idle-length stretches (4s < 5s each) before it
    // finally streams text. Total quiet time (16s) far exceeds the 5s backstop:
    // it only completes because each keepalive resets the idle timer in lockstep
    // with the CLI's own stdout timer.
    async function* aliveButQuiet(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
    }> {
      for (let i = 0; i < 4; i += 1) {
        // Spacing the keepalives out in sequence is the whole point — each must
        // arrive before the prior idle window elapses; the awaits are ordered.
        // eslint-disable-next-line no-await-in-loop -- sequential by design: keepalives are spaced out in order
        await sleep(4000);
        yield { delta: '', done: false, kind: 'keepalive' };
      }
      await sleep(4000);
      yield { delta: 'Hello', done: false, kind: 'text' };
      yield { delta: '', done: true, kind: 'text' };
    }
    openAiStreamMock.mockImplementation(aliveButQuiet);
    const { messages, publish, service } = buildService();

    const done = service.runStream(baseRun);
    await vi.advanceTimersByTimeAsync(30000);
    await done;

    const published = publish.mock.calls.map(
      ([, payload]) => payload.conversationStreamChunkAdded,
    );
    // Keepalives are surfaced as live-only phase pings (kind `keepalive`, empty
    // delta, model in metadata) but stay OUT of the transcript: the non-keepalive
    // chunks are just the single text delta + terminal done, and the turn is NOT
    // a timeout.
    const transcript = published.filter((chunk) => chunk.kind !== 'keepalive');
    expect(transcript).toEqual([
      expect.objectContaining({ delta: 'Hello', done: false, sortOrder: 0 }),
      expect.objectContaining({
        delta: '',
        done: true,
        error: null,
        sortOrder: 1,
      }),
    ]);
    const keepalives = published.filter((chunk) => chunk.kind === 'keepalive');
    expect(keepalives).toHaveLength(4);
    // Each ping names the model and consumes no sortOrder (never enters the
    // transcript's monotonic ordering, so a real chunk can reuse the value).
    expect(keepalives[0]).toEqual(
      expect.objectContaining({
        delta: '',
        done: false,
        kind: 'keepalive',
        metadataJson: JSON.stringify({ model: 'llama3' }),
        sortOrder: 0,
      }),
    );
    // The persisted assistant message is the clean text — no keepalive noise in
    // tool_metadata.
    expect(messages.appendMessages).toHaveBeenCalledWith('user-1', 'conv-1', [
      {
        content: 'Hello',
        id: 'assistant-msg-1',
        role: 'assistant',
        toolMetadata: null,
      },
    ]);
  });

  it('terminates a backend that ignores its abort signal (the race, not abort propagation)', async () => {
    vi.useFakeTimers();
    process.env.OPENTHROTTLE_CHAT_IDLE_TIMEOUT_MS = '5000';

    let capturedSignal: AbortSignal | undefined;
    // Captures the signal but NEVER observes it, then hangs — proving the
    // orchestrator's idle race (not the backend reacting to abort) ends the turn.
    async function* ignoresAbort(run: {
      signal?: AbortSignal;
    }): AsyncGenerator<{ delta: string; done: boolean; kind: string }> {
      capturedSignal = run.signal;
      yield { delta: 'x', done: false, kind: 'text' };
      await new Promise<never>(() => {});
    }
    openAiStreamMock.mockImplementation(ignoresAbort);
    const { publish, service } = buildService();

    const done = service.runStream(baseRun);
    await vi.advanceTimersByTimeAsync(5000);
    // `done` resolving at all is the proof the loop terminated despite the
    // backend ignoring its signal.
    await done;

    expect(capturedSignal?.aborted).toBe(true);
    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({ done: true });
  });

  it('cancel aborts an in-flight stream', async () => {
    let abortObserved = false;
    async function* abortable(
      _input: unknown,
    ): AsyncGenerator<{ delta: string; done: boolean; kind: string }> {
      yield { delta: 'first', done: false, kind: 'text' };
      // simulate the SDK observing the abort on the next pull
      abortObserved = true;
      throw new DOMException('aborted', 'AbortError');
    }
    openAiStreamMock.mockImplementation(abortable);
    const { publish, service } = buildService();

    const done = service.runStream(baseRun);
    service.cancel('conv-1');
    await done;

    expect(abortObserved).toBe(true);
    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({ done: true });
  });

  it('reports a live turn as active, and a cancelled one as free', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    async function* held(
      _input: unknown,
    ): AsyncGenerator<{ delta: string; done: boolean; kind: string }> {
      yield { delta: 'first', done: false, kind: 'text' };
      await gate;
      yield { delta: '', done: true, kind: 'text' };
    }
    openAiStreamMock.mockImplementation(held);
    const { service } = buildService();

    expect(service.hasActiveTurn('conv-1')).toBe(false);
    const done = service.runStream(baseRun);
    expect(service.hasActiveTurn('conv-1')).toBe(true);

    service.cancel('conv-1');
    expect(service.hasActiveTurn('conv-1')).toBe(false);

    release();
    await done;
    expect(service.hasActiveTurn('conv-1')).toBe(false);
  });

  it('reports the running turn, and nothing once it is cancelled or done', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    async function* held(
      _input: unknown,
    ): AsyncGenerator<{ delta: string; done: boolean; kind: string }> {
      yield { delta: 'first', done: false, kind: 'text' };
      await gate;
      yield { delta: '', done: true, kind: 'text' };
    }
    openAiStreamMock.mockImplementation(held);
    const { service } = buildService();

    expect(service.getActiveTurn('conv-1')).toBeNull();
    const done = service.runStream(baseRun);
    expect(service.getActiveTurn('conv-1')).toEqual({
      assistantMessageId: 'assistant-msg-1',
      startedAt: expect.any(Date),
    });

    service.cancel('conv-1');
    expect(service.getActiveTurn('conv-1')).toBeNull();

    release();
    await done;
    expect(service.getActiveTurn('conv-1')).toBeNull();
  });

  it('reports the next turn while a cancelled one is still unwinding', async () => {
    const releases: Array<() => void> = [];
    async function* held(
      _input: unknown,
    ): AsyncGenerator<{ delta: string; done: boolean; kind: string }> {
      yield { delta: 'first', done: false, kind: 'text' };
      await new Promise<void>((resolve) => {
        releases.push(resolve);
      });
      yield { delta: '', done: true, kind: 'text' };
    }
    openAiStreamMock.mockImplementation(held);
    const { service } = buildService();

    const first = service.runStream(baseRun);
    service.cancel('conv-1');
    const second = service.runStream({
      ...baseRun,
      assistantMessageId: 'assistant-2',
    });

    await vi.waitFor(() => {
      expect(releases).toHaveLength(2);
    });
    releases[0]?.();
    await first;
    expect(service.getActiveTurn('conv-1')?.assistantMessageId).toBe(
      'assistant-2',
    );

    releases[1]?.();
    await second;
    expect(service.getActiveTurn('conv-1')).toBeNull();
  });

  it('a cancelled turn unwinding does not release the next turn', async () => {
    const releases: Array<() => void> = [];
    async function* held(
      _input: unknown,
    ): AsyncGenerator<{ delta: string; done: boolean; kind: string }> {
      yield { delta: 'first', done: false, kind: 'text' };
      await new Promise<void>((resolve) => {
        releases.push(resolve);
      });
      yield { delta: '', done: true, kind: 'text' };
    }
    openAiStreamMock.mockImplementation(held);
    const { service } = buildService();

    const first = service.runStream(baseRun);
    service.cancel('conv-1');
    const second = service.runStream({
      ...baseRun,
      assistantMessageId: 'assistant-2',
    });

    // Let the first (cancelled) turn finish while the second is still live.
    await vi.waitFor(() => {
      expect(releases).toHaveLength(2);
    });
    releases[0]?.();
    await first;
    expect(service.hasActiveTurn('conv-1')).toBe(true);
    expect(service.cancel('conv-1')).toBe(true);

    releases[1]?.();
    await second;
  });

  it('routes the claude backend to the claude adapter', async () => {
    claudeStreamMock.mockReturnValue(fakeStream(['hi']));
    const { service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'claude',
      cwd: '/repo',
      sessionId: 'uuid-1',
    });

    expect(claudeStreamMock).toHaveBeenCalledOnce();
    expect(openAiStreamMock).not.toHaveBeenCalled();
    // The resume flag is threaded through to the adapter run.
    expect(claudeStreamMock.mock.calls[0]?.[0]).toMatchObject({
      resumeSession: false,
      sessionId: 'uuid-1',
    });
  });

  it('hands the turn attachments to the backend run, and omits an empty list', async () => {
    claudeStreamMock.mockImplementation(() => fakeStream(['hi']));
    const { service } = buildService();
    const attachments = [
      {
        mimeType: 'image/png',
        path: '/attachments/a.png',
        sha256: 'a'.repeat(64),
      },
    ];

    await service.runStream({ ...baseRun, attachments, backend: 'claude' });
    await service.runStream({ ...baseRun, backend: 'claude' });

    expect(claudeStreamMock.mock.calls[0]?.[0]).toMatchObject({ attachments });
    expect(claudeStreamMock.mock.calls[1]?.[0].attachments).toBeUndefined();
  });

  it('persists an opencode-minted session id from the session chunk', async () => {
    async function* opencodeStream(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield {
        delta: '',
        done: false,
        kind: 'session',
        metadata: { sessionId: 'ses_new' },
      };
      yield { delta: 'hi', done: false, kind: 'text' };
      yield { delta: '', done: true, kind: 'text' };
    }
    opencodeStreamMock.mockImplementation(opencodeStream);
    const { conversations, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'opencode',
      cwd: '/repo',
      sessionId: null,
    });

    expect(opencodeStreamMock).toHaveBeenCalledOnce();
    expect(conversations.updateMetadata).toHaveBeenCalledWith('conv-1', {
      opencodeSessionId: 'ses_new',
    });
  });

  it('mints the cursor session in the stream (not the mutation) before the first spawn, persists it, and pings liveness', async () => {
    createCursorAgentSessionMock.mockResolvedValue('cursor-new');
    cursorStreamMock.mockReturnValue(fakeStream(['hi']));
    const { conversations, publish, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
      resumeSession: true,
      sessionId: null,
    });

    // The mint happens here, in the fire-and-forget stream, with the run's cwd
    // and an abort signal so cancel tears it down too.
    expect(createCursorAgentSessionMock).toHaveBeenCalledWith({
      cwd: '/repo',
      signal: expect.any(AbortSignal),
    });
    // The minted id is threaded to the cursor adapter and persisted for resume.
    expect(cursorStreamMock.mock.calls[0]?.[0]).toMatchObject({
      sessionId: 'cursor-new',
    });
    expect(conversations.updateMetadata).toHaveBeenCalledWith('conv-1', {
      cursorSessionId: 'cursor-new',
    });
    // A keepalive liveness ping precedes any content so the composer shows
    // progress during the ~2s mint instead of sitting dead.
    const kinds = publish.mock.calls.map(
      ([, payload]) => payload.conversationStreamChunkAdded.kind,
    );
    expect(kinds[0]).toBe('keepalive');
  });

  it('reuses a persisted cursor session id without minting a new one', async () => {
    cursorStreamMock.mockReturnValue(fakeStream(['hi']));
    const { conversations, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
      resumeSession: true,
      sessionId: 'cursor-existing',
    });

    expect(createCursorAgentSessionMock).not.toHaveBeenCalled();
    expect(cursorStreamMock.mock.calls[0]?.[0]).toMatchObject({
      sessionId: 'cursor-existing',
    });
    expect(conversations.updateMetadata).not.toHaveBeenCalled();
  });

  it('skips the create-chat mint when cursor chat is routed through ACP', async () => {
    vi.stubEnv('OPENTHROTTLE_CHAT_ACP_BACKENDS', 'cursor');
    cursorStreamMock.mockReturnValue(fakeStream(['hi']));
    const { service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
    });

    expect(createCursorAgentSessionMock).not.toHaveBeenCalled();
    expect(cursorStreamMock.mock.calls[0]?.[0]).toMatchObject({
      sessionId: undefined,
    });
  });

  it('surfaces a cursor mint failure as a terminal error chunk instead of hanging (no spawn)', async () => {
    createCursorAgentSessionMock.mockRejectedValue(new Error('auth expired'));
    const { publish, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
      resumeSession: true,
      sessionId: null,
    });

    // The cursor adapter is never spawned; the mint failure ends the turn.
    expect(cursorStreamMock).not.toHaveBeenCalled();
    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({ done: true });
    // Actionable copy for the classified failure, with the raw message kept as
    // a detail line (see conversation-stream.copy.ts).
    expect(last?.error).toContain('cursor-agent could not start this chat');
    expect(last?.error).toContain('Details: auth expired');
  });

  it('retries a transient mint failure once and completes the turn', async () => {
    createCursorAgentSessionMock
      .mockRejectedValueOnce(new Error('cursor-agent exited with code 3'))
      .mockResolvedValueOnce('cursor-second-try');
    cursorStreamMock.mockReturnValue(fakeStream(['hi']));
    const { conversations, publish, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
      resumeSession: true,
      sessionId: null,
    });

    expect(createCursorAgentSessionMock).toHaveBeenCalledTimes(2);
    // The turn runs on the second attempt's id and ends clean.
    expect(cursorStreamMock.mock.calls[0]?.[0]).toMatchObject({
      sessionId: 'cursor-second-try',
    });
    expect(conversations.updateMetadata).toHaveBeenCalledWith('conv-1', {
      cursorSessionId: 'cursor-second-try',
    });
    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({ done: true, error: null });
  });

  it('stops after the attempt cap and emits exactly one terminal error, with no retry storm', async () => {
    createCursorAgentSessionMock.mockRejectedValue(
      new Error('cursor-agent exited with code 3'),
    );
    const { publish, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
      resumeSession: true,
      sessionId: null,
    });

    expect(createCursorAgentSessionMock).toHaveBeenCalledTimes(2);
    expect(cursorStreamMock).not.toHaveBeenCalled();

    const terminals = publish.mock.calls
      .map(([, payload]) => payload.conversationStreamChunkAdded)
      .filter((chunk) => chunk.done === true);
    expect(terminals).toHaveLength(1);
  });

  it('never retries an auth failure — the user must fix it, so a second wait is wasted', async () => {
    createCursorAgentSessionMock.mockRejectedValue(
      new Error(
        "Error: Authentication required. Please run 'agent login' first, or set CURSOR_API_KEY environment variable.",
      ),
    );
    const { publish, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
      resumeSession: true,
      sessionId: null,
    });

    expect(createCursorAgentSessionMock).toHaveBeenCalledTimes(1);
    const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
    expect(last).toMatchObject({ done: true });
    expect(last?.error).toContain('Authentication required');
  });

  it('never retries a missing binary', async () => {
    createCursorAgentSessionMock.mockRejectedValue(
      new Error('spawn cursor-agent ENOENT'),
    );
    const { service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      provider: 'cursor',
      resumeSession: true,
      sessionId: null,
    });

    expect(createCursorAgentSessionMock).toHaveBeenCalledTimes(1);
  });

  it('mints an ephemeral cursor session in Private mode without persisting it', async () => {
    createCursorAgentSessionMock.mockResolvedValue('cursor-ephemeral');
    cursorStreamMock.mockReturnValue(fakeStream(['hi']));
    const { conversations, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'cursor',
      cwd: '/repo',
      persist: false,
      provider: 'cursor',
      resumeSession: true,
      sessionId: null,
    });

    expect(createCursorAgentSessionMock).toHaveBeenCalledOnce();
    expect(cursorStreamMock.mock.calls[0]?.[0]).toMatchObject({
      sessionId: 'cursor-ephemeral',
    });
    // No conversation row in Private mode → the minted id is never persisted.
    expect(conversations.updateMetadata).not.toHaveBeenCalled();
  });

  it('Private mode (persist=false) streams every chunk but writes nothing to the DB', async () => {
    openAiStreamMock.mockReturnValue(fakeStream(['Hel', 'lo']));
    const { conversations, messages, publish, service } = buildService();

    await service.runStream({ ...baseRun, persist: false });

    // The live stream is unaffected: every delta + the terminal chunk publish.
    const published = publish.mock.calls.map(
      ([, payload]) => payload.conversationStreamChunkAdded,
    );
    expect(published).toEqual([
      expect.objectContaining({ delta: 'Hel', done: false, sortOrder: 0 }),
      expect.objectContaining({ delta: 'lo', done: false, sortOrder: 1 }),
      expect.objectContaining({ delta: '', done: true, sortOrder: 2 }),
    ]);
    // But nothing is persisted: no assistant message, no model snapshot.
    expect(messages.appendMessages).not.toHaveBeenCalled();
    expect(conversations.updateModelSnapshot).not.toHaveBeenCalled();
  });

  it('does not persist a CLI-minted session id in Private mode', async () => {
    async function* opencodeStream(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield {
        delta: '',
        done: false,
        kind: 'session',
        metadata: { sessionId: 'ses_new' },
      };
      yield { delta: 'hi', done: false, kind: 'text' };
      yield { delta: '', done: true, kind: 'text' };
    }
    opencodeStreamMock.mockImplementation(opencodeStream);
    const { conversations, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'opencode',
      cwd: '/repo',
      persist: false,
      sessionId: null,
    });

    expect(conversations.updateMetadata).not.toHaveBeenCalled();
  });

  it('registers a Private-mode owner via start() (user-scoped), never for a persisted stream', () => {
    openAiStreamMock.mockReturnValue(fakeStream(['x']));
    const { service } = buildService();

    service.start({ ...baseRun, persist: false });
    expect(service.isEphemeralOwner('user-1', 'conv-1')).toBe(true);
    expect(service.isEphemeralOwner('someone-else', 'conv-1')).toBe(false);

    service.start({ ...baseRun, conversationId: 'conv-2', persist: true });
    expect(service.isEphemeralOwner('user-1', 'conv-2')).toBe(false);
  });

  it('does not re-persist a session id the CLI merely echoes back', async () => {
    async function* echoSession(): AsyncGenerator<{
      delta: string;
      done: boolean;
      kind: string;
      metadata?: Record<string, unknown>;
    }> {
      yield {
        delta: '',
        done: false,
        kind: 'session',
        metadata: { sessionId: 'ses_known' },
      };
      yield { delta: '', done: true, kind: 'text' };
    }
    opencodeStreamMock.mockImplementation(echoSession);
    const { conversations, service } = buildService();

    await service.runStream({
      ...baseRun,
      backend: 'opencode',
      cwd: '/repo',
      sessionId: 'ses_known',
    });

    expect(conversations.updateMetadata).not.toHaveBeenCalled();
  });
});

describe('ConversationStreamService.subscribe (replay buffer)', () => {
  it('replays the finished turn to a late subscriber (incl. the terminal chunk)', async () => {
    openAiStreamMock.mockReturnValue(fakeStream(['Hel', 'lo']));
    const { service } = buildService();

    // Turn runs to completion before anyone subscribes.
    await service.runStream(baseRun);

    const replayed: Array<{ delta: string; done: boolean; sortOrder: number }> =
      [];
    for await (const value of service.subscribe('conv-1')) {
      replayed.push(value.conversationStreamChunkAdded);
    }

    expect(replayed).toEqual([
      expect.objectContaining({ delta: 'Hel', done: false, sortOrder: 0 }),
      expect.objectContaining({ delta: 'lo', done: false, sortOrder: 1 }),
      expect.objectContaining({ delta: '', done: true, sortOrder: 2 }),
    ]);
  });

  it('replays a reply longer than the buffer cap from its first word', async () => {
    const deltas = Array.from({ length: 6_000 }, (_, index) => `w${index} `);
    openAiStreamMock.mockReturnValue(fakeStream(deltas));
    const { service } = buildService();

    await service.runStream(baseRun);

    let body = '';
    let replayedChunks = 0;
    for await (const value of service.subscribe('conv-1')) {
      body += value.conversationStreamChunkAdded.delta;
      replayedChunks += 1;
    }

    expect(body).toBe(deltas.join(''));
    expect(replayedChunks).toBeLessThan(deltas.length);
  });

  it('starts a fresh buffer for a new turn (does not replay the prior turn)', async () => {
    const { service } = buildService();

    openAiStreamMock.mockReturnValueOnce(fakeStream(['old']));
    await service.runStream(baseRun);

    openAiStreamMock.mockReturnValueOnce(fakeStream(['new']));
    await service.runStream(baseRun);

    const replayed: string[] = [];
    for await (const value of service.subscribe('conv-1')) {
      replayed.push(value.conversationStreamChunkAdded.delta);
    }

    expect(replayed).toContain('new');
    expect(replayed).not.toContain('old');
  });

  describe('seen-through watermark', () => {
    const watermarkCalls = (
      conversations: AgentConversationsRepositoryMock,
    ): unknown[] => {
      return vi
        .mocked(conversations.updateMetadata)
        .mock.calls.filter(
          ([, patch]) => 'openaiSeenThroughSortOrder' in patch,
        );
    };

    it('records the persisted assistant sortOrder after a successful turn', async () => {
      openAiStreamMock.mockReturnValue(fakeStream(['ok']));
      const { conversations, messages, service } = buildService();
      vi.mocked(messages.appendMessages).mockResolvedValue([
        agentConversationMessagesFactory.build({ sortOrder: 7 }),
      ]);

      await service.runStream(baseRun);

      expect(conversations.updateMetadata).toHaveBeenCalledWith('conv-1', {
        openaiSeenThroughSortOrder: 7,
      });
    });

    it('does not record it when the stream fails', async () => {
      async function* failing(): AsyncGenerator<{
        delta: string;
        done: boolean;
        kind: string;
      }> {
        yield { delta: 'partial', done: false, kind: 'text' };
        throw new Error('connection reset');
      }
      openAiStreamMock.mockReturnValue(failing());
      const { conversations, messages, service } = buildService();
      vi.mocked(messages.appendMessages).mockResolvedValue([
        agentConversationMessagesFactory.build({ sortOrder: 7 }),
      ]);

      await service.runStream(baseRun);

      expect(watermarkCalls(conversations)).toEqual([]);
    });

    it('does not record it in Private mode', async () => {
      openAiStreamMock.mockReturnValue(fakeStream(['ok']));
      const { conversations, service } = buildService();

      await service.runStream({ ...baseRun, persist: false });

      expect(watermarkCalls(conversations)).toEqual([]);
    });

    it('logs and swallows a watermark write failure', async () => {
      openAiStreamMock.mockReturnValue(fakeStream(['ok']));
      const { conversations, messages, publish, service } = buildService();
      vi.mocked(messages.appendMessages).mockResolvedValue([
        agentConversationMessagesFactory.build({ sortOrder: 7 }),
      ]);
      vi.mocked(conversations.updateMetadata).mockRejectedValue(
        new Error('db down'),
      );

      await service.runStream(baseRun);

      const last = publish.mock.calls.at(-1)?.[1].conversationStreamChunkAdded;
      expect(last).toMatchObject({ done: true, error: null });
    });
  });
});
