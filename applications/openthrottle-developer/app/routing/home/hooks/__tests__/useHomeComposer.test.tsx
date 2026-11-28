import type {
  ChatModelOption,
  ChatPersonaOption,
} from '@openthrottle/react-router-chat';
import {
  CHAT_DRAFT_NEW_CONVERSATION_KEY,
  chatDraftsAtom,
  chatToolbarStateAtom,
  DEFAULT_CHAT_DRAFTS_STATE,
  DEFAULT_CHAT_TOOLBAR_STATE,
} from '@openthrottle/react-router-chat-state';
import type { ObjectUrlStub } from '@openthrottle/react-router-testing';
import { stubObjectUrls } from '@openthrottle/react-router-testing';
import { act, render, waitFor } from '@testing-library/react';
import { getDefaultStore } from 'jotai';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ConversationListContext } from '~/global/config/ConversationListContext';
import type { UseAgenticChatTurnResult } from '~/routing/home/hooks/useAgenticChatTurn';
import type { UseConversationListResult } from '~/routing/home/hooks/useConversationList';
import type { RepositoryOption } from '~/routing/home/utils/models.server';

import type { UseHomeComposerOptions } from '../useHomeComposer';
import { useHomeComposer } from '../useHomeComposer';

// No live ws client: useVoiceInput's transcription stream and useSubscription
// both no-op on a null client, so tests exercise composer state, not sockets.
vi.mock('~/services/getGraphqlWsClient', () => ({
  getGraphqlWsClient: () => null,
}));

const imageRuntime = {
  approvals: false,
  authStatus: 'authenticated',
  editApprovals: false,
  imageInput: true,
};

const store = getDefaultStore();

const openaiModel: ChatModelOption = {
  description: 'ollama',
  groupId: 'openai:ollama',
  id: 'http://localhost:11434/v1::llama3',
  label: 'llama3',
};

const visionOpenaiModel: ChatModelOption = {
  description: 'ollama',
  groupId: 'openai:ollama',
  id: 'http://localhost:11434/v1::llava',
  imageInput: true,
  label: 'llava',
};

const cliModel: ChatModelOption = {
  description: 'Claude CLI',
  groupId: 'claude',
  id: 'claude|sonnet',
  label: 'Sonnet',
};

const repositoryA: RepositoryOption = {
  defaultBranch: undefined,
  displayName: 'repo-a',
  id: 'repo-a-id',
};

const repositoryB: RepositoryOption = {
  defaultBranch: undefined,
  displayName: 'repo-b',
  id: 'repo-b-id',
};

const makeTurn = (
  overrides: Partial<UseAgenticChatTurnResult> = {},
): UseAgenticChatTurnResult => {
  return {
    canRetry: false,
    clearQueue: vi.fn(),
    conversationId: null,
    editQueued: vi.fn(),
    error: null,
    isQueuePaused: false,
    isStreaming: false,
    loadEarlier: {
      hasEarlier: false,
      isLoading: false,
      onLoadEarlier: vi.fn(),
    },
    messages: [],
    onRespondToPermission: vi.fn(),
    onRetry: vi.fn(),
    onStop: vi.fn(),
    queuedMessages: [],
    removeQueued: vi.fn(),
    reset: vi.fn(),
    restore: vi.fn(),
    resumeQueue: vi.fn(),
    sendQueuedNow: vi.fn(),
    sessionUsage: {},
    setError: vi.fn(),
    submitTurn: vi.fn(),
    ...overrides,
  };
};

const makeConversationList = (
  overrides: Partial<UseConversationListResult> = {},
): UseConversationListResult => {
  return {
    conversations: [],
    errorMessage: null,
    insert: vi.fn(),
    isLoading: false,
    isLoadingMore: false,
    loadMore: vi.fn(),
    mapConversations: vi.fn(),
    refresh: vi.fn(),
    remove: vi.fn(),
    rename: vi.fn(),
    restore: vi.fn(),
    totalCount: 0,
    ...overrides,
  };
};

const value: {
  current: ReturnType<typeof useHomeComposer> | null;
} = { current: null };

function HookProbe(props: UseHomeComposerOptions): null {
  value.current = useHomeComposer(props);
  return null;
}

function buildStub(
  overrides: Partial<UseHomeComposerOptions> = {},
): React.ReactElement {
  const props: UseHomeComposerOptions = {
    agentRuntimes: {},
    conversationList: makeConversationList(),
    defaultAgent: null,
    models: [openaiModel],
    onEnvironmentChange: undefined,
    personas: [],
    repositories: [repositoryA],
    turn: makeTurn(),
    ...overrides,
  };

  const RoutesStub = createRoutesStub([
    // eslint-disable-next-line react/no-multi-comp -- test-local harness component
    { Component: () => <HookProbe {...props} />, path: '/' },
  ]);
  return <RoutesStub />;
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

async function renderComposer(
  overrides: Partial<UseHomeComposerOptions> = {},
): Promise<ReturnType<typeof render>> {
  const result = render(buildStub(overrides));
  await flush();
  return result;
}

describe('useHomeComposer', () => {
  beforeEach(() => {
    store.set(chatDraftsAtom, DEFAULT_CHAT_DRAFTS_STATE);
    store.set(chatToolbarStateAtom, DEFAULT_CHAT_TOOLBAR_STATE);
    value.current = null;
  });

  afterEach(() => {
    store.set(chatDraftsAtom, DEFAULT_CHAT_DRAFTS_STATE);
    store.set(chatToolbarStateAtom, DEFAULT_CHAT_TOOLBAR_STATE);
  });

  test('onSubmit clears the saved draft once the turn is sent', async () => {
    const turn = makeTurn({ conversationId: 'conv-draft' });
    await renderComposer({ models: [openaiModel], turn });

    act(() => value.current?.setDraft('send me'));
    act(() => value.current?.onSubmit('send me'));

    expect(turn.submitTurn).toHaveBeenCalled();
    expect(value.current?.draft).toBe('');
    expect(store.get(chatDraftsAtom).drafts['conv-draft']).toBeUndefined();
  });

  test('a new chat drafts under the shared new-conversation key and send clears it', async () => {
    const turn = makeTurn({ conversationId: null });
    await renderComposer({ models: [openaiModel], turn });

    act(() => value.current?.setDraft('fresh'));
    act(() => value.current?.onSubmit('fresh'));

    expect(value.current?.draft).toBe('');
    expect(store.get(chatDraftsAtom).drafts[CHAT_DRAFT_NEW_CONVERSATION_KEY]).toBeUndefined(); // prettier-ignore
  });

  test('reports hasModels/hasRepositories from the discovered lists', async () => {
    await renderComposer();

    expect(value.current?.hasModels).toBe(true);
    expect(value.current?.hasRepositories).toBe(true);
    expect(value.current?.modelId).toBe(openaiModel.id);
  });

  test('falls back to the mock persona list when none is discovered', async () => {
    await renderComposer({ personas: [] });

    expect(value.current?.personas.length).toBeGreaterThan(0);
  });

  test('uses the discovered persona list when non-empty', async () => {
    const persona: ChatPersonaOption = { id: 'p1', label: 'Persona One' };
    await renderComposer({ personas: [persona] });

    expect(value.current?.personas).toEqual([persona]);
  });

  test('isCliBackend is false for the plain openai backend', async () => {
    await renderComposer({ models: [openaiModel] });

    expect(value.current?.isCliBackend).toBe(false);
  });

  test('isCliBackend is true once a CLI-backed model is selected', async () => {
    await renderComposer({ models: [cliModel] });

    expect(value.current?.modelId).toBe(cliModel.id);
    expect(value.current?.isCliBackend).toBe(true);
  });

  describe('default agent seed', () => {
    const defaultAgent = { driver: 'claude', effort: 'high', model: 'sonnet' };

    test('a remembered atom pick wins over the preference', async () => {
      store.set(chatToolbarStateAtom, {
        ...DEFAULT_CHAT_TOOLBAR_STATE,
        modelId: openaiModel.id,
      });
      await renderComposer({ defaultAgent, models: [openaiModel, cliModel] });

      expect(value.current?.modelId).toBe(openaiModel.id);
    });

    test('the preference seeds model and reasoning when the atom is empty', async () => {
      await renderComposer({ defaultAgent, models: [openaiModel, cliModel] });

      expect(value.current?.modelId).toBe(cliModel.id);
      expect(value.current?.reasoning).toBe('high');
      // Derive-only: the preference is never written into the atom.
      expect(store.get(chatToolbarStateAtom).modelId).toBeUndefined();
    });

    test('discovery seeds the model when the preference is not offered', async () => {
      await renderComposer({
        defaultAgent: { ...defaultAgent, driver: 'codex' },
        models: [openaiModel, cliModel],
      });

      expect(value.current?.modelId).toBe(openaiModel.id);
    });

    test('a composer pick after load overrides the preference', async () => {
      await renderComposer({ defaultAgent, models: [openaiModel, cliModel] });

      act(() => value.current?.setModelId(openaiModel.id));

      expect(value.current?.modelId).toBe(openaiModel.id);
    });
  });

  test('setDraft updates the draft text', async () => {
    await renderComposer();

    act(() => value.current?.setDraft('hello there'));

    expect(value.current?.draft).toBe('hello there');
  });

  test('promptHistory lists the user prompts oldest first', async () => {
    const turn = makeTurn({
      messages: [
        { body: 'first', id: 'm1', role: 'user' },
        { body: 'reply', id: 'm2', role: 'assistant' },
        { body: 'second', id: 'm3', role: 'user' },
      ],
    });
    await renderComposer({ turn });

    expect(value.current?.promptHistory).toEqual(['first', 'second']);
  });

  test('setModelId persists through the toolbar atom and reconciles back', async () => {
    await renderComposer({ models: [openaiModel, cliModel] });

    act(() => value.current?.setModelId(cliModel.id));

    expect(value.current?.modelId).toBe(cliModel.id);
    expect(store.get(chatToolbarStateAtom).modelId).toBe(cliModel.id);
  });

  test('checkouts map repositories to {id, label} pairs', async () => {
    await renderComposer({
      repositories: [
        repositoryA,
        { defaultBranch: undefined, displayName: 'repo-b', id: 'repo-b-id' },
      ],
    });

    expect(value.current?.checkouts).toEqual([
      { id: 'repo-a-id', label: 'repo-a' },
      { id: 'repo-b-id', label: 'repo-b' },
    ]);
  });

  test('onSubmit is a no-op for an empty (whitespace) message', async () => {
    const turn = makeTurn();
    await renderComposer({ turn });

    act(() => value.current?.onSubmit('   '));

    expect(turn.submitTurn).not.toHaveBeenCalled();
  });

  test('onSubmit is a no-op when no model is selected', async () => {
    const turn = makeTurn();
    await renderComposer({ models: [], turn });

    act(() => value.current?.onSubmit('hello'));

    expect(turn.submitTurn).not.toHaveBeenCalled();
  });

  test('onSubmit surfaces an error and skips submitTurn for a CLI backend with no repository', async () => {
    const turn = makeTurn();
    await renderComposer({ models: [cliModel], repositories: [], turn });

    act(() => value.current?.onSubmit('hello agent'));

    expect(turn.setError).toHaveBeenCalledWith(
      'Select a repository to run the agent in.',
    );
    expect(turn.submitTurn).not.toHaveBeenCalled();
  });

  test('onSubmit builds openai-shaped fields for the plain HTTP backend', async () => {
    const turn = makeTurn();
    await renderComposer({ models: [openaiModel], turn });

    act(() => value.current?.onSubmit('hello world'));

    expect(turn.setError).toHaveBeenCalledWith(null);
    expect(turn.submitTurn).toHaveBeenCalledWith(
      'hello world',
      expect.objectContaining({
        backend: 'openai',
        baseUrl: 'http://localhost:11434/v1',
        modelId: 'llama3',
      }),
      expect.anything(),
    );
  });

  test('onSubmit builds CLI-shaped fields with fileMentions when a repository is selected', async () => {
    const turn = makeTurn();
    await renderComposer({
      models: [cliModel],
      repositories: [repositoryA],
      turn,
    });

    act(() => value.current?.setRepositoryId(repositoryA.id));
    act(() => value.current?.onSubmit('check @src/index.ts please'));

    expect(turn.submitTurn).toHaveBeenCalledWith(
      'check @src/index.ts please',
      expect.objectContaining({
        backend: 'claude',
        fileMentions: JSON.stringify(['src/index.ts']),
        modelId: 'sonnet',
        repositoryIds: JSON.stringify([repositoryA.id]),
      }),
      expect.anything(),
    );
  });

  test('onSubmit sends every selected checkout, primary first', async () => {
    const turn = makeTurn();
    await renderComposer({
      models: [cliModel],
      repositories: [repositoryA, repositoryB],
      turn,
    });

    act(() =>
      value.current?.setRepositoryIds([repositoryB.id, repositoryA.id]),
    );
    act(() => value.current?.onSubmit('hello'));

    expect(turn.submitTurn).toHaveBeenCalledWith(
      'hello',
      expect.objectContaining({
        repositoryIds: JSON.stringify([repositoryB.id, repositoryA.id]),
      }),
      expect.anything(),
    );
  });

  describe('image attachments', () => {
    const png = new File(['x'], 'a.png', { type: 'image/png' });
    let objectUrls: ObjectUrlStub;

    beforeEach(() => {
      objectUrls = stubObjectUrls();
      // The upload route answers every image with the same attachment id.
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ id: 'att-1' }, { status: 201 })),
      );
    });

    afterEach(() => {
      objectUrls.restore();
      vi.unstubAllGlobals();
    });

    test('attaching is disabled with a reason for a runtime without imageInput', async () => {
      await renderComposer({ models: [cliModel] });

      expect(value.current?.attachmentProps.attachmentsDisabledReason).toMatch(
        /does not accept images/,
      );
    });

    test('attaching is enabled for a runtime that reports imageInput', async () => {
      await renderComposer({
        agentRuntimes: { claude: imageRuntime },
        models: [cliModel],
      });

      expect(
        value.current?.attachmentProps.attachmentsDisabledReason,
      ).toBeUndefined();
    });

    test('attaching follows the selected model for a local endpoint', async () => {
      await renderComposer({ models: [visionOpenaiModel, openaiModel] });
      act(() => value.current?.setModelId(visionOpenaiModel.id));
      expect(
        value.current?.attachmentProps.attachmentsDisabledReason,
      ).toBeUndefined();

      act(() => value.current?.setModelId(openaiModel.id));
      expect(value.current?.attachmentProps.attachmentsDisabledReason).toMatch(
        /does not accept images/,
      );
    });

    test('onSubmit sends the ready attachment ids as a JSON field and keeps the chips until accepted', async () => {
      const turn = makeTurn();
      await renderComposer({
        agentRuntimes: { claude: imageRuntime },
        models: [cliModel],
        turn,
      });

      act(() => value.current?.setRepositoryId(repositoryA.id));
      act(() => value.current?.attachmentProps.onAddFiles?.([png]));
      await flush();
      act(() => value.current?.onSubmit('what is this'));

      expect(turn.submitTurn).toHaveBeenCalledWith(
        'what is this',
        expect.objectContaining({ attachmentIds: JSON.stringify(['att-1']) }),
        expect.anything(),
      );
      // Not cleared on hand-off: the turn only reports acceptance via onAccepted.
      expect(value.current?.attachmentProps.attachments).toHaveLength(1);
    });

    test('the chips clear once the server accepts the turn', async () => {
      const turn = makeTurn({
        submitTurn: vi.fn((_message, _fields, options) => {
          options?.onAccepted();
        }),
      });
      await renderComposer({
        agentRuntimes: { claude: imageRuntime },
        models: [cliModel],
        turn,
      });

      act(() => value.current?.setRepositoryId(repositoryA.id));
      act(() => value.current?.attachmentProps.onAddFiles?.([png]));
      await flush();
      act(() => value.current?.onSubmit('what is this'));

      await waitFor(() => {
        expect(value.current?.attachmentProps.attachments).toEqual([]);
      });
    });

    test('the chips stay when the server rejects the turn', async () => {
      // A rejected start never calls onAccepted.
      const turn = makeTurn({ submitTurn: vi.fn() });
      await renderComposer({
        agentRuntimes: { claude: imageRuntime },
        models: [cliModel],
        turn,
      });

      act(() => value.current?.setRepositoryId(repositoryA.id));
      act(() => value.current?.attachmentProps.onAddFiles?.([png]));
      await flush();
      act(() => value.current?.onSubmit('what is this'));

      expect(turn.submitTurn).toHaveBeenCalled();
      expect(value.current?.attachmentProps.attachments).toHaveLength(1);
    });

    test('onSubmit omits attachmentIds when nothing is attached', async () => {
      const turn = makeTurn();
      await renderComposer({
        agentRuntimes: { claude: imageRuntime },
        models: [cliModel],
        turn,
      });

      act(() => value.current?.setRepositoryId(repositoryA.id));
      act(() => value.current?.onSubmit('hello'));

      expect(turn.submitTurn).toHaveBeenCalledWith(
        'hello',
        expect.not.objectContaining({ attachmentIds: expect.anything() }),
        expect.anything(),
      );
    });

    test('onSubmit is blocked with an error while an upload is in flight', async () => {
      const turn = makeTurn();
      await renderComposer({
        agentRuntimes: { claude: imageRuntime },
        models: [cliModel],
        turn,
      });

      act(() => value.current?.setRepositoryId(repositoryA.id));
      act(() => value.current?.attachmentProps.onAddFiles?.([png]));
      act(() => value.current?.onSubmit('too soon'));

      expect(turn.submitTurn).not.toHaveBeenCalled();
      expect(turn.setError).toHaveBeenCalledWith(
        expect.stringMatching(/uploads to finish/),
      );
    });

    test('onSubmit refuses attachments after switching to a model without imageInput', async () => {
      const turn = makeTurn();
      await renderComposer({
        agentRuntimes: { claude: imageRuntime },
        models: [cliModel, openaiModel],
        turn,
      });

      act(() => value.current?.setRepositoryId(repositoryA.id));
      act(() => value.current?.attachmentProps.onAddFiles?.([png]));
      await flush();
      act(() => value.current?.setModelId(openaiModel.id));
      act(() => value.current?.onSubmit('hello'));

      expect(turn.submitTurn).not.toHaveBeenCalled();
      expect(turn.setError).toHaveBeenCalledWith(
        expect.stringMatching(/does not accept images/),
      );
    });
  });

  test('lists a new persisted conversation at once, then refreshes once', async () => {
    const conversationList = makeConversationList();
    // A single stable RoutesStub instance reads props from a mutable ref so a
    // rerender re-invokes HookProbe without remounting the route tree (which
    // would otherwise reset the hook's internal dedupe ref).
    const propsRef: { current: UseHomeComposerOptions } = {
      current: {
        agentRuntimes: {},
        conversationList,
        defaultAgent: null,
        models: [openaiModel],
        onEnvironmentChange: undefined,
        personas: [],
        repositories: [repositoryA],
        turn: makeTurn({
          conversationId: 'conv-1',
          messages: [{ body: 'Fix the flaky test', id: 'm1', role: 'user' }],
        }),
      },
    };
    const RoutesStub = createRoutesStub([
      // eslint-disable-next-line react/no-multi-comp -- test-local harness component
      { Component: () => <HookProbe {...propsRef.current} />, path: '/' },
    ]);
    const { rerender } = render(<RoutesStub />);
    await flush();

    expect(conversationList.insert).toHaveBeenCalledTimes(1);
    expect(conversationList.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        groupId: null,
        id: 'conv-1',
        pinned: false,
        title: 'Fix the flaky test',
      }),
    );
    expect(conversationList.refresh).toHaveBeenCalledTimes(1);

    rerender(<RoutesStub />);
    await flush();

    // Same conversation id: dedupe ref prevents a second insert and refresh.
    expect(conversationList.insert).toHaveBeenCalledTimes(1);
    expect(conversationList.refresh).toHaveBeenCalledTimes(1);
  });

  test('does not insert a conversation that is already listed (a restore)', async () => {
    const conversationList = makeConversationList({
      conversations: [
        {
          groupId: null,
          id: 'conv-listed',
          pinned: false,
          status: 'active',
          title: 'Listed',
          updatedAt: '2026-11-01T00:00:00.000Z',
        },
      ],
    });

    await renderComposer({
      conversationList,
      turn: makeTurn({ conversationId: 'conv-listed' }),
    });

    expect(conversationList.insert).not.toHaveBeenCalled();
    expect(conversationList.refresh).not.toHaveBeenCalled();
  });

  describe('publishing the open conversation to the dock', () => {
    const renderWithContext = async (
      overrides: Partial<UseHomeComposerOptions>,
    ): Promise<ReturnType<typeof vi.fn>> => {
      const setActiveConversationId = vi.fn();
      const contextValue = {
        activeConversationId: null,
        list: makeConversationList(),
        setActiveConversationId,
      };
      const props: UseHomeComposerOptions = {
        agentRuntimes: {},
        conversationList: makeConversationList(),
        defaultAgent: null,
        models: [openaiModel],
        onEnvironmentChange: undefined,
        personas: [],
        repositories: [repositoryA],
        turn: makeTurn(),
        ...overrides,
      };
      const RoutesStub = createRoutesStub([
        {
          // eslint-disable-next-line react/no-multi-comp -- test-local harness component
          Component: () => (
            <ConversationListContext.Provider value={contextValue}>
              <HookProbe {...props} />
            </ConversationListContext.Provider>
          ),
          path: '/',
        },
      ]);
      render(<RoutesStub />);
      await flush();

      return setActiveConversationId;
    };

    test('publishes a persisted conversation id', async () => {
      const setActiveConversationId = await renderWithContext({
        turn: makeTurn({ conversationId: 'conv-new' }),
      });

      expect(setActiveConversationId).toHaveBeenLastCalledWith('conv-new');
    });

    test('publishes null for a blank thread', async () => {
      const setActiveConversationId = await renderWithContext({});

      expect(setActiveConversationId).toHaveBeenLastCalledWith(null);
    });

    test('publishes null for a Private conversation, which has no row', async () => {
      store.set(chatToolbarStateAtom, {
        ...DEFAULT_CHAT_TOOLBAR_STATE,
        persist: false,
      });

      const setActiveConversationId = await renderWithContext({
        turn: makeTurn({ conversationId: 'conv-private' }),
      });

      expect(setActiveConversationId).toHaveBeenLastCalledWith(null);
    });
  });

  test('does not list the conversation when the turn is Private (persist=false)', async () => {
    const conversationList = makeConversationList();
    store.set(chatToolbarStateAtom, {
      ...DEFAULT_CHAT_TOOLBAR_STATE,
      persist: false,
    });

    await renderComposer({
      conversationList,
      turn: makeTurn({ conversationId: 'conv-private' }),
    });

    expect(conversationList.insert).not.toHaveBeenCalled();
    expect(conversationList.refresh).not.toHaveBeenCalled();
  });
});
