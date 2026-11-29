// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@openthrottle/react-router-graphql', () => ({
  executeGraphqlWithAuth: vi.fn(),
}));

const { executeGraphqlWithAuth } =
  await import('@openthrottle/react-router-graphql');
const { DiscoverAgentClisDocument, DiscoverLocalModelsDocument } =
  await import('~/__generated__/graphql');
const {
  loadComposerData,
  loadComposerModels,
  loadDefaultAgent,
  loadRepositories,
} = await import('../models.server');

const mockExecute = vi.mocked(executeGraphqlWithAuth);

/** @description One local ollama endpoint exposing a single model. */
const LOCAL_PAYLOAD = {
  discoverLocalModels: {
    endpoints: [
      {
        baseUrl: 'http://localhost:11434/v1',
        host: 'localhost',
        models: ['llama3'],
        port: 11434,
        provider: 'ollama',
      },
    ],
    scannedAt: '2026-06-19T00:00:00.000Z',
    scannedHosts: ['localhost'],
  },
};

/** @description One chat-capable, base-URL-capable driver so the driver×endpoint join fires. */
const AGENT_PAYLOAD = {
  discoverAgentClis: {
    agents: [
      {
        chatCapable: true,
        driver: 'cursor',
        enabled: true,
        label: 'Cursor Agent',
        models: ['gpt-5.2'],
        supportsCustomBaseUrl: true,
        version: '2026.06.15',
      },
    ],
    scannedAt: '2026-06-19T00:00:00.000Z',
  },
};

const BOTH_PAYLOAD = { ...AGENT_PAYLOAD, ...LOCAL_PAYLOAD };

const request = (): Request => {
  return new Request('http://localhost/');
};

/** @description The GraphQL documents used across the two discovery fetches. */
function calledDocuments(): unknown[] {
  return mockExecute.mock.calls.map((call) => call[1]);
}

describe('loadComposerData', () => {
  beforeEach(() => {
    mockExecute.mockReset();
  });

  test('fetches each discovery query once and returns models plus agent runtimes', async () => {
    mockExecute.mockResolvedValue({
      ...BOTH_PAYLOAD,
      discoverAgentClis: {
        agents: [
          {
            ...AGENT_PAYLOAD.discoverAgentClis.agents[0],
            authState: { status: 'unauthenticated' },
            capabilities: {
              approvals: true,
              editApprovals: false,
              imageInput: true,
            },
          },
        ],
      },
    });

    const data = await loadComposerData(request());

    expect(mockExecute).toHaveBeenCalledTimes(2);
    expect(data.models).toHaveLength(3);
    expect(data.agentRuntimes).toEqual({
      cursor: {
        approvals: true,
        authStatus: 'unauthenticated',
        editApprovals: false,
        imageInput: true,
      },
    });
  });

  test('returns empty runtimes when agent discovery fails', async () => {
    mockExecute
      .mockRejectedValueOnce(new Error('agent scan failed'))
      .mockResolvedValueOnce(LOCAL_PAYLOAD);

    const data = await loadComposerData(request());

    expect(data.agentRuntimes).toEqual({});
    expect(data.models).toHaveLength(1);
  });
});

describe('loadComposerModels', () => {
  beforeEach(() => {
    mockExecute.mockReset();
  });

  test('issues each discovery query exactly once and derives all three lists', async () => {
    mockExecute.mockResolvedValue(BOTH_PAYLOAD);

    const models = await loadComposerModels(request());

    // The whole point of the dedup: two fetches total, one per query — NOT the
    // previous four (local ×2, agent ×2).
    expect(mockExecute).toHaveBeenCalledTimes(2);
    const documents = calledDocuments();
    expect(documents).toContain(DiscoverAgentClisDocument);
    expect(documents).toContain(DiscoverLocalModelsDocument);

    // local (1) + agent (1) + driver×endpoint (1), in that order.
    expect(models).toHaveLength(3);
    expect(models[0]?.description).toBe('ollama'); // local endpoint model
    expect(models[1]?.subLabel).toBe('Cursor Agent'); // agent CLI model
    expect(models[1]?.label).toBe('gpt-5.2');
    expect(models[2]?.subLabel).toBe('Cursor Agent'); // driver × local endpoint
    expect(models[2]?.description).toContain('(local)');
    expect(models[2]?.label).toBe('llama3');
  });

  test('degrades to just local models when agent discovery fails', async () => {
    // Promise.all order: agent fetch first, local fetch second.
    mockExecute
      .mockRejectedValueOnce(new Error('agent scan failed'))
      .mockResolvedValueOnce(LOCAL_PAYLOAD);

    const models = await loadComposerModels(request());

    expect(mockExecute).toHaveBeenCalledTimes(2);
    // No agent options and no driver×endpoint join (both need the agent payload).
    expect(models).toHaveLength(1);
    expect(models[0]?.description).toBe('ollama');
  });

  test('keeps agent CLI options when only local discovery fails', async () => {
    mockExecute
      .mockResolvedValueOnce(AGENT_PAYLOAD)
      .mockRejectedValueOnce(new Error('local scan failed'));

    const models = await loadComposerModels(request());

    expect(models).toHaveLength(1);
    expect(models[0]?.subLabel).toBe('Cursor Agent');
  });

  test('waits for a slow agent discovery rather than resolving local-only', async () => {
    mockExecute
      .mockImplementationOnce(async () => {
        // Settles a macrotask after the local scan, so agents arrive last.
        await new Promise((resolve) => setImmediate(resolve));
        return AGENT_PAYLOAD;
      })
      .mockResolvedValueOnce(LOCAL_PAYLOAD);

    const models = await loadComposerModels(request());

    expect(models.map((model) => model.subLabel)).toContain('Cursor Agent');
    expect(models).toHaveLength(3);
  });

  test('returns an empty list when both discovery queries fail', async () => {
    mockExecute.mockRejectedValue(new Error('everything failed'));

    const models = await loadComposerModels(request());

    expect(models).toEqual([]);
  });
});

describe('loadRepositories', () => {
  beforeEach(() => {
    mockExecute.mockReset();
  });

  test('carries the identity fields the picker disambiguates on', async () => {
    mockExecute.mockResolvedValue({
      workspaceLocalRepositories: [
        {
          displayName: 'monorepo',
          filesystemPath: '/Users/matt/Development/openthrottle',
          gitDefaultBranch: 'main',
          gitRemoteUrl: 'git@github.com:openthrottle/monorepo.git',
          id: 'repo-a',
          project: { name: 'OpenThrottle' },
        },
      ],
    });

    expect(await loadRepositories(request())).toEqual([
      {
        branch: undefined,
        defaultBranch: 'main',
        displayName: 'monorepo',
        filesystemPath: '/Users/matt/Development/openthrottle',
        id: 'repo-a',
        projectName: 'OpenThrottle',
        remoteUrl: 'git@github.com:openthrottle/monorepo.git',
      },
    ]);
  });

  test('normalizes the nullable fields to undefined for a local-only checkout', async () => {
    mockExecute.mockResolvedValue({
      workspaceLocalRepositories: [
        {
          displayName: 'scratch',
          filesystemPath: '/tmp/scratch',
          gitDefaultBranch: null,
          gitRemoteUrl: null,
          id: 'repo-b',
          project: null,
        },
      ],
    });

    expect(await loadRepositories(request())).toEqual([
      {
        branch: undefined,
        defaultBranch: undefined,
        displayName: 'scratch',
        filesystemPath: '/tmp/scratch',
        id: 'repo-b',
        projectName: undefined,
        remoteUrl: undefined,
      },
    ]);
  });

  test('keeps the inspected current branch apart from the default and carries the checkout kind', async () => {
    mockExecute.mockResolvedValue({
      workspaceLocalRepositories: [
        {
          displayName: 'plan-0b6dfaf8',
          filesystemPath: '/wt/plan-0b6dfaf8',
          gitCurrentBranch: 'openthrottle/plan-0b6dfaf8',
          gitDefaultBranch: 'main',
          gitRemoteUrl: 'git@github.com:openthrottle/monorepo.git',
          id: 'wt-1',
          kind: 'worktree',
          project: null,
        },
      ],
    });

    const [option] = await loadRepositories(request());

    expect(option?.branch).toBe('openthrottle/plan-0b6dfaf8');
    expect(option?.defaultBranch).toBe('main');
    expect(option?.kind).toBe('worktree');
  });

  test('returns an empty list when the query fails', async () => {
    mockExecute.mockRejectedValue(new Error('unauthorized'));

    expect(await loadRepositories(request())).toEqual([]);
  });
});

describe('loadDefaultAgent', () => {
  beforeEach(() => {
    mockExecute.mockReset();
  });

  test('returns the saved default agent', async () => {
    mockExecute.mockResolvedValue({
      userPreferences: {
        defaultAgent: { driver: 'claude', effort: 'high', model: 'opus' },
      },
    });

    expect(await loadDefaultAgent(request())).toEqual({
      driver: 'claude',
      effort: 'high',
      model: 'opus',
    });
  });

  test('returns null when no default agent is saved', async () => {
    mockExecute.mockResolvedValue({ userPreferences: { defaultAgent: null } });

    expect(await loadDefaultAgent(request())).toBeNull();
  });

  test('returns null when the query fails', async () => {
    mockExecute.mockRejectedValue(new Error('unauthorized'));

    expect(await loadDefaultAgent(request())).toBeNull();
  });
});
