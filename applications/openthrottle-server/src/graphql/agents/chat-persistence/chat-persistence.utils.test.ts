import { createMock } from '@golevelup/ts-vitest';
import { NotFoundException } from '@nestjs/common';
import {
  AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
  AUTH_PRINCIPAL_KIND_USER,
} from '@openthrottle/nestjs-auth';
import type {
  AgentConversationMessagesRepository,
  AgentConversationsRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  agentConversationMessagesFactory,
  agentConversationsFactory,
  createAgentConversationMessagesRepositoryMock,
  createAgentConversationsRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import { describe, expect, test } from 'vitest';

import { AgentsChatTurnResult } from '../agents.object.ts';
import { PERSISTED_CONVERSATION_NOT_FOUND_ERROR } from './chat-persistence.constants.ts';
import {
  parseAgentsChatTurnToolMetadata,
  persistSuccessfulAgentsChatTurn,
  resolveHumanUserForPersist,
  resolvePersistedConversation,
} from './chat-persistence.utils.ts';

describe('agents-chat-persistence', () => {
  describe('resolveHumanUserForPersist', () => {
    test('returns human principal', () => {
      expect(
        resolveHumanUserForPersist({
          kind: AUTH_PRINCIPAL_KIND_USER,
          readOnly: false,
          sub: 'user-1',
        }),
      ).toEqual({
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: false,
        sub: 'user-1',
      });
    });

    test('returns null for service account', () => {
      expect(
        resolveHumanUserForPersist({
          kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
          sub: 'sa-1',
        }),
      ).toBeNull();
    });
  });

  describe('resolvePersistedConversation', () => {
    test('creates a conversation when conversationId is omitted', async () => {
      const repository = createAgentConversationsRepositoryMock();

      repository.createConversation.mockResolvedValue(
        agentConversationsFactory.build({ id: 'new-conversation-id' }),
      );

      const result = await resolvePersistedConversation(
        createMock<AgentConversationsRepository>(repository),
        {
          conversationId: null,
          message: 'Hello there',
          userId: 'user-1',
        },
      );

      expect(result).toEqual({
        conversationId: 'new-conversation-id',
        ok: true,
      });
      expect(repository.createConversation).toHaveBeenCalledWith('user-1', {
        title: 'Hello there',
      });
    });

    test('returns not found when conversation is not owned', async () => {
      const repository = createAgentConversationsRepositoryMock();

      repository.getConversationForUser.mockRejectedValue(
        new NotFoundException(),
      );

      const result = await resolvePersistedConversation(
        createMock<AgentConversationsRepository>(repository),
        {
          conversationId: 'missing-id',
          message: 'Hello',
          userId: 'user-1',
        },
      );

      expect(result).toEqual({
        errorMessage: PERSISTED_CONVERSATION_NOT_FOUND_ERROR,
        ok: false,
      });
    });
  });

  describe('parseAgentsChatTurnToolMetadata', () => {
    test('parses JSON objects', () => {
      expect(parseAgentsChatTurnToolMetadata('{"tool":"health"}')).toEqual({
        tool: 'health',
      });
    });

    test('returns null for empty input', () => {
      expect(parseAgentsChatTurnToolMetadata(null)).toBeNull();
    });
  });

  describe('persistSuccessfulAgentsChatTurn', () => {
    test('appends turn with routing metadata', async () => {
      const messagesRepository =
        createAgentConversationMessagesRepositoryMock();

      messagesRepository.appendTurn.mockResolvedValue({
        assistantMessage: agentConversationMessagesFactory.build(),
        userMessage: agentConversationMessagesFactory.build(),
      });
      const turn = new AgentsChatTurnResult();

      turn.assistantText = 'Done';
      turn.errorMessage = null;
      turn.toolMetadataJson = JSON.stringify({ tool: 'health' });

      await persistSuccessfulAgentsChatTurn({
        agentConversationMessagesRepository:
          createMock<AgentConversationMessagesRepository>(messagesRepository),
        conversationId: 'conv-1',
        llmRouterUsed: true,
        message: 'health',
        route: {
          args: {},
          confidence: 0.9,
          reason: 'llm_fallback:mock',
          tool: 'health',
        },
        routerModelSnapshot: {
          modelName: 'gpt-4o-mini',
          modelProvider: 'openai',
        },
        turn,
        userId: 'user-1',
      });

      expect(messagesRepository.appendTurn).toHaveBeenCalledWith(
        'user-1',
        'conv-1',
        {
          assistantContent: 'Done',
          modelName: 'gpt-4o-mini',
          modelProvider: 'openai',
          routingConfidence: 0.9,
          routingModel: 'gpt-4o-mini',
          routingReason: 'llm_fallback:mock',
          routingTier: 'llm',
          toolMetadata: { tool: 'health' },
          userContent: 'health',
        },
      );
    });
  });
});
