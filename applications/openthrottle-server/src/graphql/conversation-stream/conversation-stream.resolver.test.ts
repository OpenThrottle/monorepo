import { createMock } from '@golevelup/ts-vitest';
import type { ChatCompletionMessage } from '@openthrottle/agentic-conversation-backend';
import type { AuthPrincipal } from '@openthrottle/nestjs-auth';
import {
  AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
  AUTH_PRINCIPAL_KIND_USER,
} from '@openthrottle/nestjs-auth';
import type { NestjsModelDiscoveryService } from '@openthrottle/nestjs-model-discovery';
import type { LoggerService } from '@openthrottle/nestjs-modules';
import type {
  AgentConversationMessageAttachment,
  AgentConversationMessageAttachmentsRepository,
  AgentConversationMessagesRepository,
  AgentConversationsRepository,
  CustomPrompt,
  CustomPromptsRepository,
  RepositoryCheckout,
  RepositoryCheckoutsRepository,
  UserDisabledAgentClisRepository,
} from '@openthrottle/nestjs-repositories-server';
import type {
  AgentConversationMessageAttachmentsRepositoryMock,
  AgentConversationMessagesRepositoryMock,
  AgentConversationsRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import {
  agentConversationMessagesFactory,
  agentConversationsFactory,
  createAgentConversationMessageAttachmentsRepositoryMock,
  createAgentConversationMessagesRepositoryMock,
  createAgentConversationsRepositoryMock,
  createCustomPromptsRepositoryMock,
  createUserDisabledAgentClisRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import type { DiscoveryResult } from '@openthrottle/openthrottle-agentic-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AttachmentStoreService } from '../../services/attachment-store/attachment-store.service.ts';
import { CheckoutPathService } from '../../services/checkout-path/checkout-path.service.ts';
import {
  PROMPT_HISTORY_WINDOW,
  TURN_IN_PROGRESS_ERROR,
} from './conversation-stream.constants.ts';
import { ConversationStreamResolver } from './conversation-stream.resolver.ts';
import type { ConversationStreamService } from './conversation-stream.service.ts';

const { createCursorAgentSessionMock, resolveAcpPermissionMock } = vi.hoisted(
  () => ({
    createCursorAgentSessionMock: vi.fn(),
    resolveAcpPermissionMock: vi.fn(),
  }),
);

vi.mock(
  '@openthrottle/agentic-conversation-backend',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@openthrottle/agentic-conversation-backend')
    >()),
    createCursorAgentSession: createCursorAgentSessionMock,
    resolveAcpPermission: resolveAcpPermissionMock,
  }),
);

const human: AuthPrincipal = {
  kind: AUTH_PRINCIPAL_KIND_USER,
  readOnly: false,
  sub: 'user-1',
};
const serviceAccount: AuthPrincipal = {
  kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
  sub: 'sa-1',
};

const discovery: DiscoveryResult = {
  endpoints: [
    {
      baseUrl: 'http://localhost:11434/v1',
      host: 'localhost',
      models: ['llama3', 'llava'],
      port: 11434,
      provider: 'ollama',
      visionModels: ['llava'],
    },
  ],
  scannedAt: '2026-06-17T00:00:00.000Z',
  scannedHosts: ['localhost'],
};

const conversation = agentConversationsFactory.build({
  id: 'conv-1',
  userId: 'user-1',
});
const userMessage = agentConversationMessagesFactory.build({
  id: 'user-msg-1',
  role: 'user',
});

/** @description An unlinked PNG upload owned by user-1. */
function buildAttachment(
  id: string,
  overrides: Partial<AgentConversationMessageAttachment> = {},
): AgentConversationMessageAttachment {
  return {
    byteSize: 100,
    createdAt: new Date('2026-06-17T00:00:00.000Z'),
    height: 10,
    id,
    messageId: null,
    mimeType: 'image/png',
    originalName: null,
    sha256: id.padEnd(64, '0'),
    updatedAt: new Date('2026-06-17T00:00:00.000Z'),
    userId: 'user-1',
    width: 10,
    ...overrides,
  };
}

function build(): {
  agentIsEnabled: ReturnType<typeof vi.fn>;
  agentModelIsEnabled: ReturnType<typeof vi.fn>;
  attachmentStoreTouch: ReturnType<typeof vi.fn>;
  attachmentsRepository: AgentConversationMessageAttachmentsRepositoryMock;
  conversations: AgentConversationsRepositoryMock;
  messages: AgentConversationMessagesRepositoryMock;
  modelDiscovery: NestjsModelDiscoveryService;
  personaFindOne: ReturnType<typeof vi.fn>;
  repositories: RepositoryCheckoutsRepository;
  resolver: ConversationStreamResolver;
  streamService: ConversationStreamService;
} {
  const agentIsEnabled = vi.fn().mockResolvedValue(true);
  const agentModelIsEnabled = vi.fn().mockResolvedValue(true);
  const disabledAgentClis = createMock<UserDisabledAgentClisRepository>({
    ...createUserDisabledAgentClisRepositoryMock(),
    isEnabled: agentIsEnabled,
    isModelEnabled: agentModelIsEnabled,
  });
  const conversations = createAgentConversationsRepositoryMock();
  conversations.createConversation.mockResolvedValue(conversation);
  conversations.getConversationForUser.mockResolvedValue(conversation);
  conversations.updateMetadata.mockResolvedValue(conversation);
  const messages = createAgentConversationMessagesRepositoryMock();
  messages.appendMessages.mockResolvedValue([userMessage]);
  messages.listMessagesForConversation.mockResolvedValue([userMessage]);
  messages.remove.mockResolvedValue(userMessage);
  const customPromptsMock = createCustomPromptsRepositoryMock();
  const personaFindOne = customPromptsMock.findVisibleById;
  const customPrompts = createMock<CustomPromptsRepository>(customPromptsMock);
  const modelDiscovery = createMock<NestjsModelDiscoveryService>({
    discover: vi.fn().mockResolvedValue(discovery),
  });
  // The real CheckoutPathService over a mocked checkouts repository, so these
  // tests keep pinning the ownership check and the spawn cwd end to end.
  const repositories = createMock<RepositoryCheckoutsRepository>({
    findByIdForUser: vi.fn().mockResolvedValue(null),
  });
  const streamService = createMock<ConversationStreamService>({
    cancel: vi.fn().mockReturnValue(true),
    // Default: no turn is running, so a start proceeds.
    hasActiveTurn: vi.fn().mockReturnValue(false),
    // Default: no ephemeral (Private-mode) stream is registered. Persisted
    // conversations authorize via the DB ownership check; the Private-mode
    // authorization test overrides this to true.
    isEphemeralOwner: vi.fn().mockReturnValue(false),
    start: vi.fn(),
    subscribe: vi.fn().mockReturnValue({ next: vi.fn() }),
  });
  const logger = createMock<LoggerService>({
    debug: vi.fn(),
    warn: vi.fn(),
  });
  const attachmentsRepository =
    createAgentConversationMessageAttachmentsRepositoryMock();
  attachmentsRepository.linkToMessage.mockImplementation(async (ids) => {
    return ids.length;
  });
  const attachmentStoreTouch = vi.fn();
  const resolver = new ConversationStreamResolver(
    new CheckoutPathService(repositories, logger),
    disabledAgentClis,
    createMock<AgentConversationsRepository>(conversations),
    customPrompts,
    logger,
    createMock<AgentConversationMessagesRepository>(messages),
    modelDiscovery,
    streamService,
    createMock<AgentConversationMessageAttachmentsRepository>(
      attachmentsRepository,
    ),
    createMock<AttachmentStoreService>({ touch: attachmentStoreTouch }),
  );
  return {
    agentIsEnabled,
    agentModelIsEnabled,
    attachmentStoreTouch,
    attachmentsRepository,
    conversations,
    messages,
    modelDiscovery,
    personaFindOne,
    repositories,
    resolver,
    streamService,
  };
}

describe('ConversationStreamResolver.startConversationStream', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a conversation, persists the user message, and starts the stream', async () => {
    const { resolver, streamService } = build();

    const result = await resolver.startConversationStream(human, {
      baseUrl: 'http://localhost:11434/v1',
      conversationId: null,
      message: 'hello',
      modelId: 'llama3',
    });

    expect(result.errorMessage).toBeNull();
    expect(result.conversationId).toBe('conv-1');
    expect(result.userMessageId).toBe('user-msg-1');
    expect(result.assistantMessageId).toEqual(expect.any(String));
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        assistantMessageId: result.assistantMessageId,
        baseUrl: 'http://localhost:11434/v1',
        conversationId: 'conv-1',
        model: 'llama3',
        provider: 'ollama',
        userId: 'user-1',
      }),
    );
  });

  it('refuses a second turn while one is running, persisting nothing', async () => {
    const { messages, resolver, streamService } = build();
    vi.mocked(streamService.hasActiveTurn).mockReturnValue(true);

    const result = await resolver.startConversationStream(human, {
      baseUrl: 'http://localhost:11434/v1',
      conversationId: 'conv-1',
      message: 'one more thing',
      modelId: 'llama3',
    });

    expect(result.errorMessage).toBe(TURN_IN_PROGRESS_ERROR);
    expect(result.assistantMessageId).toBeNull();
    expect(streamService.hasActiveTurn).toHaveBeenCalledWith('conv-1');
    expect(messages.appendMessages).not.toHaveBeenCalled();
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('threads @-mention fileMentions onto the run for structured context injection', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );
    createCursorAgentSessionMock.mockResolvedValue('cursor-sess-1');

    const result = await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      fileMentions: ['src/app.ts', 'lib/util.ts'],
      message: 'check @src/app.ts and @lib/util.ts',
      modelId: null,
      personaId: null,
      repositoryId: 'repo-1',
    });

    // fileMentions is now honored: it is threaded onto the run so the adapter
    // can inject the paths as genuine turn context.
    expect(result.errorMessage).toBeNull();
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'cursor',
        cwd: '/repo/checkout',
        fileMentions: ['src/app.ts', 'lib/util.ts'],
      }),
    );
  });

  it('narrows reasoning + service tier onto the run for a CLI backend', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );
    createCursorAgentSessionMock.mockResolvedValue('cursor-sess-1');

    await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      permissionMode: 'fullAccess',
      reasoning: 'high',
      repositoryId: 'repo-1',
      serviceTier: 'fast',
    });

    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'cursor',
        permissionMode: 'fullAccess',
        reasoning: 'high',
        serviceTier: 'fast',
      }),
    );
  });

  it('rejects a CLI backend the user has disabled, without starting a stream', async () => {
    const { agentIsEnabled, resolver, streamService } = build();
    agentIsEnabled.mockResolvedValue(false);

    const result = await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      permissionMode: null,
      reasoning: null,
      repositoryId: 'repo-1',
      serviceTier: null,
    });

    expect(agentIsEnabled).toHaveBeenCalledWith('user-1', 'cursor');
    expect(result.errorMessage).toMatch(/cursor agent is disabled/);
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('rejects a CLI backend whose targeted model the user has disabled, without starting a stream', async () => {
    const { agentModelIsEnabled, resolver, streamService } = build();
    agentModelIsEnabled.mockResolvedValue(false);

    const result = await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: 'gpt-5.2',
      permissionMode: null,
      reasoning: null,
      repositoryId: 'repo-1',
      serviceTier: null,
    });

    expect(agentModelIsEnabled).toHaveBeenCalledWith(
      'user-1',
      'cursor',
      'gpt-5.2',
    );
    expect(result.errorMessage).toMatch(/gpt-5.2 model is disabled/);
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('does not gate the openai HTTP path on agent enablement', async () => {
    const { agentIsEnabled, resolver } = build();
    agentIsEnabled.mockResolvedValue(false);

    const result = await resolver.startConversationStream(human, {
      backend: 'openai',
      baseUrl: 'http://localhost:11434/v1',
      conversationId: null,
      message: 'hello',
      modelId: 'llama3',
    });

    expect(agentIsEnabled).not.toHaveBeenCalled();
    expect(result.errorMessage).toBeNull();
  });

  it('drops an unrecognized reasoning/tier string (transport guard) to null', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );
    createCursorAgentSessionMock.mockResolvedValue('cursor-sess-1');

    await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      reasoning: 'bogus',
      repositoryId: 'repo-1',
      serviceTier: 'nonsense',
    });

    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({ reasoning: null, serviceTier: null }),
    );
  });

  it('Private mode (persist=false): no row, no user-message write, streams a synthetic id', async () => {
    const { conversations, messages, resolver, streamService } = build();

    const result = await resolver.startConversationStream(human, {
      baseUrl: 'http://localhost:11434/v1',
      conversationId: null,
      message: 'do not save me',
      modelId: 'llama3',
      persist: false,
    });

    expect(result.errorMessage).toBeNull();
    // A synthetic id is minted — never the created-row id (nothing is created).
    expect(result.conversationId).toEqual(expect.any(String));
    expect(result.conversationId).not.toBe('conv-1');
    expect(result.userMessageId).toBeNull();
    expect(conversations.createConversation).not.toHaveBeenCalled();
    expect(messages.appendMessages).not.toHaveBeenCalled();
    expect(messages.listMessagesForConversation).not.toHaveBeenCalled();
    // The current message is the entire (single-turn) prompt context.
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: result.conversationId,
        messages: [{ content: 'do not save me', role: 'user' }],
        persist: false,
      }),
    );
  });

  it('Private mode with a CLI backend runs a fresh session with no metadata reads/writes', async () => {
    const { conversations, repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: null,
      conversationId: null,
      message: 'ephemeral agent turn',
      modelId: null,
      persist: false,
      repositoryId: 'repo-1',
    });

    expect(result.errorMessage).toBeNull();
    // No conversation row exists in Private mode, so metadata is neither read nor written.
    expect(conversations.getConversationForUser).not.toHaveBeenCalled();
    expect(conversations.updateMetadata).not.toHaveBeenCalled();
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'claude',
        persist: false,
        resumeSession: false,
        sessionId: expect.any(String),
      }),
    );
  });

  it('rejects an unauthenticated (non-human) caller', async () => {
    const { resolver, streamService } = build();

    const result = await resolver.startConversationStream(serviceAccount, {
      baseUrl: 'http://localhost:11434/v1',
      conversationId: null,
      message: 'hello',
      modelId: 'llama3',
    });

    expect(result.errorMessage).toBe('Human authentication required.');
    expect(result.conversationId).toBeNull();
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('rejects a model/endpoint not present in discovery (SSRF guard)', async () => {
    const { resolver, streamService } = build();

    const result = await resolver.startConversationStream(human, {
      baseUrl: 'http://evil.example.com/v1',
      conversationId: null,
      message: 'hello',
      modelId: 'llama3',
    });

    expect(result.errorMessage).toContain('Unknown model or endpoint');
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('routes a cursor backend: resolves the repo cwd, records the repo, and starts the stream WITHOUT minting (mint is deferred to the stream)', async () => {
    const { conversations, repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'do the thing',
      modelId: null,
      personaId: 'architect',
      repositoryId: 'repo-1',
    });

    expect(result.errorMessage).toBeNull();
    // The mutation must NOT spawn `cursor-agent create-chat` — that ~2s mint is
    // deferred to ConversationStreamService.runStream so the composer stays
    // responsive. It records the repository up front and hands the stream a null
    // session id for it to fill in.
    expect(createCursorAgentSessionMock).not.toHaveBeenCalled();
    expect(conversations.updateMetadata).toHaveBeenCalledWith(
      'conv-1',
      expect.objectContaining({ cursorRepositoryId: 'repo-1' }),
    );
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'cursor',
        cwd: '/repo/checkout',
        provider: 'cursor',
        resumeSession: true,
        sessionId: null,
        systemPrompt: expect.stringContaining('Architect'),
      }),
    );
  });

  it('resolves a cursor persona system prompt from the custom_prompts registry by id', async () => {
    const { personaFindOne, repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );
    createCursorAgentSessionMock.mockResolvedValue('cursor-sess-1');
    personaFindOne.mockResolvedValue(
      createMock<CustomPrompt>({
        content: 'You are the registry persona.',
        promptType: 'personas',
      }),
    );
    const personaId = '11111111-1111-4111-8111-111111111111';

    await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'hi',
      modelId: null,
      personaId,
      repositoryId: 'repo-1',
    });

    expect(personaFindOne).toHaveBeenCalledWith(personaId, 'user-1');
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        systemPrompt: 'You are the registry persona.',
      }),
    );
  });

  it('ignores a persona id the caller cannot see or that is not a persona', async () => {
    const { personaFindOne, repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );
    createCursorAgentSessionMock.mockResolvedValue('cursor-sess-1');
    const personaId = '22222222-2222-4222-8222-222222222222';
    const request: Parameters<typeof resolver.startConversationStream>[1] = {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'hi',
      modelId: null,
      personaId,
      repositoryId: 'repo-1',
    };

    // Another user's persona is invisible: the lookup returns null.
    personaFindOne.mockResolvedValue(null);
    await resolver.startConversationStream(human, request);
    expect(streamService.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ systemPrompt: null }),
    );

    // A visible row of another prompt type is not a persona.
    personaFindOne.mockResolvedValue(
      createMock<CustomPrompt>({
        content: 'A skill, not a persona.',
        promptType: 'skills',
      }),
    );
    await resolver.startConversationStream(human, request);
    expect(streamService.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ systemPrompt: null }),
    );
  });

  it('routes a claude backend: mints a UUID session (no create round-trip), resumeSession false', async () => {
    const { conversations, repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: null,
      conversationId: null,
      message: 'do the thing',
      modelId: null,
      personaId: 'architect',
      repositoryId: 'repo-1',
    });

    expect(result.errorMessage).toBeNull();
    // claude does not use cursor's create-chat round-trip.
    expect(createCursorAgentSessionMock).not.toHaveBeenCalled();
    expect(conversations.updateMetadata).toHaveBeenCalledWith(
      'conv-1',
      expect.objectContaining({ claudeSessionId: expect.any(String) }),
    );
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'claude',
        cwd: '/repo/checkout',
        provider: 'claude',
        resumeSession: false,
        sessionId: expect.any(String),
        systemPrompt: expect.stringContaining('Architect'),
      }),
    );
  });

  it('routes an opencode backend: no session id up front (opencode mints it), resumeSession false', async () => {
    const { conversations, repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'opencode',
      baseUrl: null,
      conversationId: null,
      message: 'do the thing',
      modelId: null,
      personaId: null,
      repositoryId: 'repo-1',
    });

    expect(result.errorMessage).toBeNull();
    expect(createCursorAgentSessionMock).not.toHaveBeenCalled();
    // Only the repository id is persisted up front; opencode mints the session.
    expect(conversations.updateMetadata).toHaveBeenCalledWith('conv-1', {
      opencodeRepositoryId: 'repo-1',
    });
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'opencode',
        cwd: '/repo/checkout',
        provider: 'opencode',
        resumeSession: false,
        sessionId: null,
      }),
    );
  });

  it('routes a base-URL-capable CLI backend against a discovered local endpoint', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'opencode',
      baseUrl: 'http://localhost:11434/v1',
      conversationId: null,
      message: 'do the thing',
      modelId: 'llama3',
      personaId: null,
      repositoryId: 'repo-1',
    });

    expect(result.errorMessage).toBeNull();
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'opencode',
        baseUrl: 'http://localhost:11434/v1',
        cwd: '/repo/checkout',
        model: 'llama3',
      }),
    );
  });

  it('rejects a non-base-URL-capable CLI backend (claude) targeting a local endpoint', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: 'http://localhost:11434/v1',
      conversationId: null,
      message: 'do the thing',
      modelId: 'llama3',
      personaId: null,
      repositoryId: 'repo-1',
    });

    expect(result.errorMessage).toContain(
      'cannot target a custom local endpoint',
    );
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('rejects a CLI + baseUrl not present in discovery (SSRF guard)', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'opencode',
      baseUrl: 'http://evil.example.com/v1',
      conversationId: null,
      message: 'do the thing',
      modelId: 'llama3',
      personaId: null,
      repositoryId: 'repo-1',
    });

    expect(result.errorMessage).toContain('Unknown model or endpoint');
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('resumes an existing CLI session from conversation metadata without re-minting', async () => {
    const { conversations, repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/checkout',
      }),
    );
    vi.mocked(conversations.getConversationForUser).mockResolvedValue(
      agentConversationsFactory.build({
        id: 'conv-1',
        metadata: { claudeSessionId: 'uuid-existing' },
        userId: 'user-1',
      }),
    );

    await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: null,
      conversationId: 'conv-1',
      message: 'again',
      modelId: null,
      personaId: null,
      repositoryId: 'repo-1',
    });

    expect(conversations.updateMetadata).not.toHaveBeenCalled();
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        backend: 'claude',
        resumeSession: true,
        sessionId: 'uuid-existing',
      }),
    );
  });

  it('rejects a cursor backend when the repository is not owned/found', async () => {
    const { resolver, streamService } = build();

    const result = await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: 'conv-1',
      message: 'hi',
      modelId: null,
      personaId: null,
      repositoryId: 'missing-repo',
    });

    expect(result.errorMessage).toBe('Repository not found.');
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('rejects an unsupported backend (allowlist enforcement)', async () => {
    const { resolver, streamService } = build();

    const result = await resolver.startConversationStream(human, {
      backend: 'rm-rf-backend',
      baseUrl: null,
      conversationId: null,
      message: 'hi',
      modelId: null,
      personaId: null,
      repositoryId: null,
    });

    expect(result.errorMessage).toContain('Unsupported backend');
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('rejects an empty message', async () => {
    const { resolver, streamService } = build();

    const result = await resolver.startConversationStream(human, {
      baseUrl: 'http://localhost:11434/v1',
      conversationId: null,
      message: '   ',
      modelId: 'llama3',
    });

    expect(result.errorMessage).toBe('Message is required.');
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('resolves repositoryIds primary-first: index 0 is the cwd, the rest are granted directories', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockImplementation((id: string) =>
      Promise.resolve(
        createMock<RepositoryCheckout>({
          filesystemPath: `/repo/${id}`,
        }),
      ),
    );

    const result = await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      repositoryIds: ['repo-primary', 'repo-second'],
    });

    expect(result.errorMessage).toBeNull();
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        additionalDirectories: ['/repo/repo-second'],
        cwd: '/repo/repo-primary',
      }),
    );
  });

  it("ownership-checks EVERY id, refusing the turn when a secondary is not the caller's", async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockImplementation((id: string) => {
      if (id !== 'repo-primary') {
        return Promise.resolve(null);
      }
      return Promise.resolve(
        createMock<RepositoryCheckout>({
          filesystemPath: '/repo/repo-primary',
        }),
      );
    });

    const result = await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      repositoryIds: ['repo-primary', 'someone-elses-repo'],
    });

    expect(result.errorMessage).toBe('Repository not found.');
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('caps the array server-side for a backend with no --add-dir, ignoring the client', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockImplementation((id: string) =>
      Promise.resolve(
        createMock<RepositoryCheckout>({
          filesystemPath: `/repo/${id}`,
        }),
      ),
    );
    createCursorAgentSessionMock.mockResolvedValue('cursor-sess-1');

    await resolver.startConversationStream(human, {
      backend: 'cursor',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      repositoryIds: ['repo-primary', 'repo-second', 'repo-third'],
    });

    // cursor has no additional-directory concept: the extras never reach it,
    // and the secondaries are not even ownership-resolved.
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        additionalDirectories: [],
        cwd: '/repo/repo-primary',
      }),
    );
    expect(repositories.findByIdForUser).toHaveBeenCalledTimes(1);
  });

  it('honors a legacy single repositoryId as a one-element list', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({
        filesystemPath: '/repo/legacy',
      }),
    );

    await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      repositoryId: 'repo-legacy',
    });

    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        additionalDirectories: [],
        cwd: '/repo/legacy',
      }),
    );
  });

  it('prefers repositoryIds over a stale sibling repositoryId', async () => {
    const { repositories, resolver, streamService } = build();
    vi.mocked(repositories.findByIdForUser).mockImplementation((id: string) =>
      Promise.resolve(
        createMock<RepositoryCheckout>({
          filesystemPath: `/repo/${id}`,
        }),
      ),
    );

    await resolver.startConversationStream(human, {
      backend: 'claude',
      baseUrl: null,
      conversationId: null,
      message: 'go',
      modelId: null,
      repositoryId: 'stale',
      repositoryIds: ['repo-chosen'],
    });

    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({ cwd: '/repo/repo-chosen' }),
    );
  });
});

describe('ConversationStreamResolver.startConversationStream attachments', () => {
  const start = {
    backend: 'cursor',
    baseUrl: null,
    conversationId: null,
    message: 'what is this?',
    modelId: null,
    repositoryIds: ['repo-primary'],
  };

  /** `build()` with a checkout the cursor backend can run in. */
  function buildWithCheckout(): ReturnType<typeof build> {
    const built = build();
    vi.mocked(built.repositories.findByIdForUser).mockResolvedValue(
      createMock<RepositoryCheckout>({ filesystemPath: '/repo/repo-primary' }),
    );
    return built;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    // cursor takes images only when its chat is routed over ACP.
    vi.stubEnv('OPENTHROTTLE_CHAT_ACP_BACKENDS', 'cursor');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  /** Runs the mutation and returns the rejection, so a test can read its extensions. */
  async function rejection(
    resolver: ConversationStreamResolver,
    attachmentIds: string[],
    backend = 'cursor',
  ): Promise<unknown> {
    return resolver
      .startConversationStream(human, { ...start, attachmentIds, backend })
      .then(
        () => null,
        (error: unknown) => error,
      );
  }

  it('refuses a backend that takes no images, before any row is created', async () => {
    const { conversations, resolver, streamService } = buildWithCheckout();

    const error = await rejection(resolver, ['att-1'], 'grok');

    expect(error).toMatchObject({
      extensions: {
        code: 'BAD_USER_INPUT',
        reason: 'ATTACHMENTS_UNSUPPORTED',
      },
    });
    expect(conversations.createConversation).not.toHaveBeenCalled();
    expect(streamService.start).not.toHaveBeenCalled();
  });

  describe('when a CLI targets a discovered local endpoint', () => {
    const local = {
      ...start,
      attachmentIds: ['att-1'],
      backend: 'codex',
      baseUrl: 'http://localhost:11434/v1',
    };

    it('refuses a text-only model, before any row is created', async () => {
      const { conversations, resolver } = buildWithCheckout();

      const error = await resolver
        .startConversationStream(human, { ...local, modelId: 'llama3' })
        .then(
          () => null,
          (caught: unknown) => caught,
        );

      expect(error).toMatchObject({
        extensions: { reason: 'ATTACHMENTS_UNSUPPORTED' },
      });
      expect(conversations.createConversation).not.toHaveBeenCalled();
    });

    it('passes the gate for a vision model the endpoint lists', async () => {
      const { attachmentsRepository, resolver } = buildWithCheckout();
      attachmentsRepository.findOwnedByIds.mockResolvedValue([]);

      const error = await resolver
        .startConversationStream(human, { ...local, modelId: 'llava' })
        .then(
          () => null,
          (caught: unknown) => caught,
        );

      expect(error).toMatchObject({
        extensions: { reason: 'ATTACHMENT_NOT_FOUND' },
      });
      expect(attachmentsRepository.findOwnedByIds).toHaveBeenCalledWith(
        ['att-1'],
        'user-1',
      );
    });
  });

  it('refuses more than 8 distinct ids, counting duplicates once', async () => {
    const { resolver } = buildWithCheckout();
    const nine = Array.from({ length: 9 }, (_, index) => `att-${index}`);

    expect(await rejection(resolver, nine)).toMatchObject({
      extensions: { code: 'BAD_USER_INPUT', reason: 'TOO_MANY_ATTACHMENTS' },
    });
  });

  it('answers an unknown or foreign id with ATTACHMENT_NOT_FOUND', async () => {
    const { attachmentsRepository, resolver, streamService } =
      buildWithCheckout();
    // findOwnedByIds drops ids the caller does not own, so foreign and unknown look the same.
    attachmentsRepository.findOwnedByIds.mockResolvedValue([
      buildAttachment('att-1'),
    ]);

    const error = await rejection(resolver, ['att-1', 'att-foreign']);

    expect(error).toMatchObject({
      extensions: {
        code: 'BAD_USER_INPUT',
        reason: 'ATTACHMENT_NOT_FOUND',
      },
    });
    expect(attachmentsRepository.findOwnedByIds).toHaveBeenCalledWith(
      ['att-1', 'att-foreign'],
      'user-1',
    );
    expect(streamService.start).not.toHaveBeenCalled();
  });

  it('answers an already-linked id with ATTACHMENT_NOT_FOUND', async () => {
    const { attachmentsRepository, resolver } = buildWithCheckout();
    attachmentsRepository.findOwnedByIds.mockResolvedValue([
      buildAttachment('att-1', { messageId: 'older-msg' }),
    ]);

    expect(await rejection(resolver, ['att-1'])).toMatchObject({
      extensions: { reason: 'ATTACHMENT_NOT_FOUND' },
    });
  });

  it('answers a file the store cannot resolve (outside the root, gone) with ATTACHMENT_NOT_FOUND', async () => {
    const { attachmentsRepository, attachmentStoreTouch, resolver } =
      buildWithCheckout();
    attachmentsRepository.findOwnedByIds.mockResolvedValue([
      buildAttachment('att-1'),
    ]);
    attachmentStoreTouch.mockResolvedValue({
      message: 'attachment resolves outside the attachments root',
      ok: false,
      reason: 'OUTSIDE_ROOT',
    });

    expect(await rejection(resolver, ['att-1'])).toMatchObject({
      extensions: { reason: 'ATTACHMENT_NOT_FOUND' },
    });
    expect(attachmentsRepository.linkToMessage).not.toHaveBeenCalled();
  });

  it('dedupes ids, hands the files to the stream in order, and links them to the persisted user message', async () => {
    const {
      attachmentsRepository,
      attachmentStoreTouch,
      resolver,
      streamService,
    } = buildWithCheckout();
    attachmentsRepository.findOwnedByIds.mockResolvedValue([
      buildAttachment('att-2'),
      buildAttachment('att-1'),
    ]);
    attachmentStoreTouch.mockImplementation(async (sha256: string) => ({
      ok: true,
      value: `/root/${sha256}.png`,
    }));

    const result = await resolver.startConversationStream(human, {
      ...start,
      attachmentIds: ['att-1', 'att-2', 'att-1'],
    });

    expect(result.errorMessage).toBeNull();
    expect(attachmentsRepository.findOwnedByIds).toHaveBeenCalledWith(
      ['att-1', 'att-2'],
      'user-1',
    );
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        attachments: [
          {
            mimeType: 'image/png',
            path: `/root/${'att-1'.padEnd(64, '0')}.png`,
            sha256: 'att-1'.padEnd(64, '0'),
          },
          {
            mimeType: 'image/png',
            path: `/root/${'att-2'.padEnd(64, '0')}.png`,
            sha256: 'att-2'.padEnd(64, '0'),
          },
        ],
      }),
    );
    expect(attachmentsRepository.linkToMessage).toHaveBeenCalledWith(
      ['att-1', 'att-2'],
      'user-msg-1',
      'user-1',
    );
  });

  it('lets a Private turn attach without linking the rows', async () => {
    const {
      attachmentsRepository,
      attachmentStoreTouch,
      resolver,
      streamService,
    } = buildWithCheckout();
    attachmentsRepository.findOwnedByIds.mockResolvedValue([
      buildAttachment('att-1'),
    ]);
    attachmentStoreTouch.mockResolvedValue({ ok: true, value: '/root/a.png' });

    await resolver.startConversationStream(human, {
      ...start,
      attachmentIds: ['att-1'],
      persist: false,
    });

    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({
        attachments: [expect.objectContaining({ path: '/root/a.png' })],
      }),
    );
    expect(attachmentsRepository.linkToMessage).not.toHaveBeenCalled();
  });

  it('fails the losing turn of a concurrent double-send: ATTACHMENT_NOT_FOUND, cleanup, no stream', async () => {
    const {
      attachmentsRepository,
      attachmentStoreTouch,
      messages,
      resolver,
      streamService,
    } = buildWithCheckout();
    attachmentsRepository.findOwnedByIds.mockResolvedValue([
      buildAttachment('att-1'),
      buildAttachment('att-2'),
    ]);
    attachmentStoreTouch.mockImplementation(async (sha256: string) => ({
      ok: true,
      value: `/root/${sha256}.png`,
    }));
    // The other turn linked att-2 between our read and our link.
    attachmentsRepository.linkToMessage.mockResolvedValue(1);

    expect(await rejection(resolver, ['att-1', 'att-2'])).toMatchObject({
      extensions: {
        code: 'BAD_USER_INPUT',
        reason: 'ATTACHMENT_NOT_FOUND',
      },
    });
    expect(attachmentsRepository.unlinkFromMessage).toHaveBeenCalledWith(
      'user-msg-1',
      'user-1',
    );
    expect(messages.remove).toHaveBeenCalledWith('user-msg-1');
    expect(streamService.start).not.toHaveBeenCalled();
  });

  describe('openai backend (per-model vision)', () => {
    const openAiStart = {
      ...start,
      backend: 'openai',
      baseUrl: 'http://localhost:11434/v1',
      repositoryIds: undefined,
    };

    it('refuses images for a model the endpoint does not report as vision-capable', async () => {
      const { conversations, resolver, streamService } = build();

      const error = await resolver
        .startConversationStream(human, {
          ...openAiStart,
          attachmentIds: ['att-1'],
          modelId: 'llama3',
        })
        .then(
          () => null,
          (thrown: unknown) => thrown,
        );

      expect(error).toMatchObject({
        extensions: {
          code: 'BAD_USER_INPUT',
          reason: 'ATTACHMENTS_UNSUPPORTED',
        },
      });
      expect(conversations.createConversation).not.toHaveBeenCalled();
      expect(streamService.start).not.toHaveBeenCalled();
    });

    it('hands the images to the stream for a vision-capable model', async () => {
      const {
        attachmentsRepository,
        attachmentStoreTouch,
        resolver,
        streamService,
      } = build();
      attachmentsRepository.findOwnedByIds.mockResolvedValue([
        buildAttachment('att-1'),
      ]);
      attachmentStoreTouch.mockResolvedValue({
        ok: true,
        value: '/root/a.png',
      });

      const result = await resolver.startConversationStream(human, {
        ...openAiStart,
        attachmentIds: ['att-1'],
        modelId: 'llava',
      });

      expect(result.errorMessage).toBeNull();
      expect(streamService.start).toHaveBeenCalledWith(
        expect.objectContaining({
          attachments: [expect.objectContaining({ path: '/root/a.png' })],
          backend: 'openai',
        }),
      );
    });
  });

  it('does not touch the attachment services when no ids are sent', async () => {
    const { attachmentsRepository, resolver, streamService } =
      buildWithCheckout();

    await resolver.startConversationStream(human, start);

    expect(attachmentsRepository.findOwnedByIds).not.toHaveBeenCalled();
    expect(attachmentsRepository.linkToMessage).not.toHaveBeenCalled();
    expect(streamService.start).toHaveBeenCalledWith(
      expect.objectContaining({ attachments: [] }),
    );
  });
});

describe('ConversationStreamResolver.cancelConversationStream', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('cancels for an owned conversation', async () => {
    const { resolver, streamService } = build();

    await expect(
      resolver.cancelConversationStream(human, 'conv-1'),
    ).resolves.toBe(true);
    expect(streamService.cancel).toHaveBeenCalledWith('conv-1');
  });

  it('returns false for a non-human caller', async () => {
    const { resolver, streamService } = build();

    await expect(
      resolver.cancelConversationStream(serviceAccount, 'conv-1'),
    ).resolves.toBe(false);
    expect(streamService.cancel).not.toHaveBeenCalled();
  });
});

describe('ConversationStreamResolver.respondToConversationPermission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolves the pending request for an owned conversation', async () => {
    const { conversations, resolver } = build();
    resolveAcpPermissionMock.mockReturnValueOnce(true);

    await expect(
      resolver.respondToConversationPermission(human, 'conv-1', 'req-1', 'yes'),
    ).resolves.toBe(true);
    expect(conversations.getConversationForUser).toHaveBeenCalledWith(
      'user-1',
      'conv-1',
    );
    expect(resolveAcpPermissionMock).toHaveBeenCalledWith('req-1', 'yes');
  });

  it('cancels the request when no option is given', async () => {
    const { resolver } = build();
    resolveAcpPermissionMock.mockReturnValueOnce(true);

    await resolver.respondToConversationPermission(
      human,
      'conv-1',
      'req-1',
      undefined,
    );

    expect(resolveAcpPermissionMock).toHaveBeenCalledWith('req-1', null);
  });

  it('returns false for an unknown or settled request id', async () => {
    const { resolver } = build();
    resolveAcpPermissionMock.mockReturnValueOnce(false);

    await expect(
      resolver.respondToConversationPermission(human, 'conv-1', 'gone', 'yes'),
    ).resolves.toBe(false);
  });

  it('returns false without resolving when the caller does not own the conversation', async () => {
    const { conversations, resolver } = build();
    vi.mocked(conversations.getConversationForUser).mockRejectedValueOnce(
      new Error('Agent conversation not found'),
    );

    await expect(
      resolver.respondToConversationPermission(human, 'conv-2', 'req-1', 'yes'),
    ).resolves.toBe(false);
    expect(resolveAcpPermissionMock).not.toHaveBeenCalled();
  });

  it('returns false for a non-human caller', async () => {
    const { resolver } = build();

    await expect(
      resolver.respondToConversationPermission(
        serviceAccount,
        'conv-1',
        'req-1',
        'yes',
      ),
    ).resolves.toBe(false);
    expect(resolveAcpPermissionMock).not.toHaveBeenCalled();
  });
});

describe('ConversationStreamResolver.conversationStreamChunkAdded', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('subscribes (with replay) for an authenticated owner', async () => {
    const { conversations, resolver, streamService } = build();

    await resolver.conversationStreamChunkAdded('conv-1', { userId: 'user-1' });

    expect(conversations.getConversationForUser).toHaveBeenCalledWith(
      'user-1',
      'conv-1',
    );
    expect(streamService.subscribe).toHaveBeenCalledWith('conv-1');
  });

  it('throws when the connection is unauthenticated', async () => {
    const { resolver, streamService } = build();

    await expect(
      resolver.conversationStreamChunkAdded('conv-1', {}),
    ).rejects.toThrow('authenticated connection');
    expect(streamService.subscribe).not.toHaveBeenCalled();
  });

  it('rejects when the caller does not own the conversation', async () => {
    const { conversations, resolver, streamService } = build();
    vi.mocked(conversations.getConversationForUser).mockRejectedValueOnce(
      new Error('Agent conversation not found'),
    );

    await expect(
      resolver.conversationStreamChunkAdded('conv-1', { userId: 'user-1' }),
    ).rejects.toThrow('not found');
    expect(streamService.subscribe).not.toHaveBeenCalled();
  });

  it('authorizes a Private-mode subscription via the ephemeral-owner registry when no row exists', async () => {
    const { conversations, resolver, streamService } = build();
    // Private-mode ids have no row, so the DB ownership check throws...
    vi.mocked(conversations.getConversationForUser).mockRejectedValueOnce(
      new Error('Agent conversation not found'),
    );
    // ...but the stream service confirms this user owns the ephemeral stream.
    vi.mocked(streamService.isEphemeralOwner).mockReturnValue(true);

    await resolver.conversationStreamChunkAdded('ephemeral-1', {
      userId: 'user-1',
    });

    expect(streamService.isEphemeralOwner).toHaveBeenCalledWith(
      'user-1',
      'ephemeral-1',
    );
    expect(streamService.subscribe).toHaveBeenCalledWith('ephemeral-1');
  });

  describe('backend handoff', () => {
    const priorRows = [
      agentConversationMessagesFactory.build({
        content: 'claude question',
        id: 'm0',
        role: 'user',
        sortOrder: 0,
      }),
      agentConversationMessagesFactory.build({
        content: 'claude answer',
        id: 'm1',
        role: 'assistant',
        sortOrder: 1,
      }),
      agentConversationMessagesFactory.build({
        content: 'now cursor',
        id: 'user-msg-1',
        role: 'user',
        sortOrder: 2,
      }),
    ];

    const arrange = (
      metadata: Record<string, unknown>,
    ): ReturnType<typeof build> => {
      const built = build();
      vi.mocked(built.repositories.findByIdForUser).mockResolvedValue(
        createMock<RepositoryCheckout>({
          filesystemPath: '/repo/checkout',
        }),
      );
      vi.mocked(built.conversations.getConversationForUser).mockResolvedValue(
        agentConversationsFactory.build({
          id: 'conv-1',
          metadata,
          userId: 'user-1',
        }),
      );
      vi.mocked(built.messages.listMessagesForConversation).mockResolvedValue(
        priorRows,
      );

      return built;
    };

    const startedMessages = (
      streamService: ConversationStreamService,
    ): ReadonlyArray<ChatCompletionMessage> => {
      return vi.mocked(streamService.start).mock.calls[0]?.[0].messages ?? [];
    };

    const start = (
      resolver: ConversationStreamResolver,
      backend: string,
    ): Promise<unknown> => {
      return resolver.startConversationStream(human, {
        backend,
        baseUrl: backend === 'openai' ? 'http://localhost:11434/v1' : null,
        conversationId: 'conv-1',
        message: 'now cursor',
        modelId: backend === 'openai' ? 'llama3' : null,
        repositoryId: 'repo-1',
      });
    };

    it('prefixes the latest user message with the turns a switched-to backend missed', async () => {
      const { resolver, streamService } = arrange({
        claudeSeenThroughSortOrder: 1,
        cursorSessionId: 'cursor-sess',
      });

      await start(resolver, 'cursor');

      const messages = startedMessages(streamService);
      const last = messages?.at(-1);
      expect(last?.content).toContain('User: claude question');
      expect(last?.content).toContain('Assistant: claude answer');
      expect(last?.content).toMatch(/\n\nnow cursor$/);
      expect(messages?.[0]?.content).toBe('claude question');
    });

    it('injects nothing when the backend has seen every prior message', async () => {
      const { resolver, streamService } = arrange({
        cursorSeenThroughSortOrder: 1,
        cursorSessionId: 'cursor-sess',
      });

      await start(resolver, 'cursor');

      const messages = startedMessages(streamService);
      expect(messages?.at(-1)?.content).toBe('now cursor');
    });

    it('never injects for openai, which replays the full history', async () => {
      const { resolver, streamService } = arrange({});

      await start(resolver, 'openai');

      const messages = startedMessages(streamService);
      expect(messages?.at(-1)?.content).toBe('now cursor');
    });

    it('sends the newest messages of a thread longer than the window', async () => {
      const built = arrange({});
      const longThread = Array.from({ length: 150 }, (_, index) => {
        return agentConversationMessagesFactory.build({
          content: `message ${index}`,
          id: index === 149 ? 'user-msg-1' : `m${index}`,
          role: index % 2 === 0 ? 'user' : 'assistant',
          sortOrder: index,
        });
      });
      // Honor the repository's paging contract so the window is exercised.
      vi.mocked(built.messages.listMessagesForConversation).mockImplementation(
        async (_userId, _conversationId, options = {}) => {
          const limit = options.limit ?? 100;
          const offset = options.offset ?? 0;
          if (options.fromNewest === true) {
            const end = longThread.length - offset;

            return longThread.slice(Math.max(end - limit, 0), end);
          }

          return longThread.slice(offset, offset + limit);
        },
      );

      await start(built.resolver, 'openai');

      const messages = startedMessages(built.streamService);
      expect(messages).toHaveLength(PROMPT_HISTORY_WINDOW);
      expect(messages.at(-1)?.content).toBe('message 149');
      expect(messages[0]?.content).toBe('message 50');
    });

    it('hands the persisted prompt to the stream to publish', async () => {
      const { resolver, streamService } = arrange({});

      await start(resolver, 'openai');

      expect(streamService.start).toHaveBeenCalledWith(
        expect.objectContaining({
          userMessage: { content: 'now cursor', id: 'user-msg-1' },
        }),
      );
    });

    it('leaves a Private-mode turn untouched', async () => {
      const { resolver, streamService } = arrange({});

      await resolver.startConversationStream(human, {
        backend: 'cursor',
        baseUrl: null,
        conversationId: null,
        message: 'now cursor',
        modelId: null,
        persist: false,
        repositoryId: 'repo-1',
      });

      expect(streamService.start).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [{ content: 'now cursor', role: 'user' }],
          userMessage: null,
        }),
      );
    });
  });
});
