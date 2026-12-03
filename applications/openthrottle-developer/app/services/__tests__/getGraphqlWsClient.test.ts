import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const createGraphqlWsClient = vi.hoisted(() => {
  return vi.fn((options: { readonly url: string }) => {
    return { url: options.url };
  });
});

vi.mock('@openthrottle/react-router-graphql', () => {
  return { createGraphqlWsClient };
});

vi.mock('@openthrottle/react-router-utils', () => {
  return { IS_BROWSER: true };
});

const loadGetGraphqlWsClient = async () => {
  vi.resetModules();
  // tests/setup.ts stubs this module suite-wide; this spec needs the real one.
  const mod = await vi.importActual<typeof import('../getGraphqlWsClient')>(
    '../getGraphqlWsClient',
  );
  return mod.getGraphqlWsClient;
};

const originalEnv = window.env;

describe('getGraphqlWsClient', () => {
  beforeEach(() => {
    createGraphqlWsClient.mockClear();
  });

  afterEach(() => {
    window.env = originalEnv;
  });

  test.each([
    ['http://localhost:6010', 'ws://localhost:6010/graphql'],
    ['https://api.example.test/', 'wss://api.example.test/graphql'],
    ['https://api.example.test///', 'wss://api.example.test/graphql'],
  ])('derives the socket url for %s', async (apiUrl, expected) => {
    window.env = { ...originalEnv, API_URL_EXTERNAL: apiUrl };
    const getGraphqlWsClient = await loadGetGraphqlWsClient();

    getGraphqlWsClient();

    expect(createGraphqlWsClient).toHaveBeenCalledTimes(1);
    expect(createGraphqlWsClient.mock.calls[0]?.[0].url).toBe(expected);
  });

  test('returns null without an external API url', async () => {
    window.env = { ...originalEnv, API_URL_EXTERNAL: '' };
    const getGraphqlWsClient = await loadGetGraphqlWsClient();

    expect(getGraphqlWsClient()).toBeNull();
    expect(createGraphqlWsClient).not.toHaveBeenCalled();
  });
});
