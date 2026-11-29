// @vitest-environment node
import { buildAuthCookie } from '@openthrottle/react-router-auth';
import * as graphqlWithAuth from '@openthrottle/react-router-graphql';
import { createLoaderArgs } from '@openthrottle/react-router-testing';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { Route } from '@/app/+types/root';
import {
  GetMyDefaultEditorDocument,
  GetMyPermissionsDocument,
  GetMyUserDocument,
  GetRootHealthDocument,
  WorkspaceEditorId,
} from '~/__generated__/graphql';
import type { HomeComposerData } from '~/routing/home/utils/home-composer-cache';
import {
  clearHomeComposerCache,
  readHomeComposerCache,
  writeHomeComposerCache,
} from '~/routing/home/utils/home-composer-cache';

import { loader, shouldRevalidate } from '../../root';

vi.mock('@openthrottle/react-router-graphql', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@openthrottle/react-router-graphql')>();
  return {
    ...actual,
    executeGraphqlWithAuth: vi.fn(),
  };
});

// The loader reads getEnvironment() for the server-only API_URL_INTERNAL
// (diagnostics) and getPublicEnv() for the client-serialized `env`. Neither the
// node nor jsdom test env populates those keys, so stub both accessors with a
// deterministic env. The public stub omits server-only keys (API_URL_INTERNAL)
// to mirror what actually ships to window.env. FEATURE_BETA_PREVIEW is forced
// on so the beta-preview redirect path is exercised deterministically — the
// real export resolves from process.env at module load, so a local `.env`
// setting FEATURE_BETA_PREVIEW=false would otherwise silently disable the
// redirect and fail these tests. Everything else stays real.
const PUBLIC_ENV = {
  API_URL_EXTERNAL: 'http://localhost:6021',
  APP_ENV: 'test',
  APP_NAME: 'openthrottle-developer',
  APP_NAME_SHORT: 'ot-dev',
  APP_URL: 'http://localhost:6020',
  APP_URL_ADMIN: 'http://localhost:6010',
  APP_URL_CMS: 'http://localhost:6030',
  APP_URL_DEVELOPER: 'http://localhost:6020',
  APP_URL_SERVER: 'http://localhost:6021',
  APP_URL_WEBSITE: 'http://localhost:6050',
  APP_VERSION: '0.0.0',
  NODE_ENV: 'test',
  ROLLBAR_TOKEN: 'test-token',
} as const;

vi.mock('@openthrottle/react-router-utils', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@openthrottle/react-router-utils')>();
  return {
    ...actual,
    FEATURE_BETA_PREVIEW: true,
    getEnvironment: () => ({
      ...PUBLIC_ENV,
      API_URL_INTERNAL: 'http://localhost:6021',
    }),
    getPublicEnv: () => ({ ...PUBLIC_ENV }),
  };
});

const mockExecuteGraphqlWithAuth = vi.mocked(
  graphqlWithAuth.executeGraphqlWithAuth,
);

const HEALTHY = {
  api: 'healthy',
  database: 'healthy',
  redis: 'healthy',
  websocket: 'healthy',
};

/** @description A real cookie header carrying the auth JWT under the app's cookie name. */
const COOKIE_WITH_TOKEN = buildAuthCookie('jwt-token-value');

/**
 * @description Build root loader args. `url` is supplied by app middleware in production; in
 * tests we pass it explicitly alongside a matching Request (mirrors the other
 * `*.loader.test.ts` helpers in this folder).
 */
const loaderArgs = (
  url: string,
  options?: { readonly cookie?: string },
): Route.LoaderArgs => {
  return {
    ...createLoaderArgs<Route.LoaderArgs>({
      headers: options?.cookie ? { cookie: options.cookie } : undefined,
      url,
    }),
    // The root loader reads `url` (supplied by app middleware in production).
    url: new URL(url),
  };
};

/** @description Narrows a loader result to a `Response` (redirect) without a cast. */
function assertIsResponse(value: unknown): asserts value is Response {
  if (!(value instanceof Response)) {
    throw new Error('Expected loader result to be a Response');
  }
}

/** @description Narrows a loader result to the non-`Response` (data) branch without a cast. */
function assertIsData<T>(value: T): asserts value is Exclude<T, Response> {
  if (value instanceof Response) {
    throw new Error('Expected loader result not to be a Response');
  }
}

/**
 * @description Resolve the three GraphQL calls the loader makes (concurrently) when a token
 * is present: GetRootHealth (health poll), GetMyUser (session user) and
 * GetMyPermissions (`myPermissions`).
 */
const resolveHealthThenUser = (user: unknown): void => {
  mockExecuteGraphqlWithAuth.mockImplementation(async (_request, document) => {
    if (document === GetRootHealthDocument) {
      return { serverHealth: HEALTHY };
    }
    if (document === GetMyUserDocument) {
      return { me: user };
    }
    if (document === GetMyPermissionsDocument) {
      return { myPermissions: ['blog:draft'] };
    }
    if (document === GetMyDefaultEditorDocument) {
      return { userPreferences: { defaultEditor: WorkspaceEditorId.Cursor } };
    }
    throw new Error('unexpected GraphQL document');
  });
};

describe('root loader: token gate + protected-prefix redirect', () => {
  beforeEach(() => {
    mockExecuteGraphqlWithAuth.mockReset();
  });

  test('redirects to /auth with redirectUrl for a protected path with no token (no GraphQL call)', async () => {
    const result = await loader(loaderArgs('http://localhost/dashboard'));

    expect(result).toBeInstanceOf(Response);
    assertIsResponse(result);
    expect(result.status).toBe(302);
    expect(result.headers.get('location')).toBe(
      '/auth?redirectUrl=%2Fdashboard',
    );
    expect(mockExecuteGraphqlWithAuth).not.toHaveBeenCalled();
  });

  test('redirects nested protected paths (prefix match) to /auth, carrying the deep link, when no token', async () => {
    const result = await loader(
      loaderArgs('http://localhost/plans/abc/tasks/def?tab=notes'),
    );

    expect(result).toBeInstanceOf(Response);
    assertIsResponse(result);
    expect(result.headers.get('location')).toBe(
      '/auth?redirectUrl=%2Fplans%2Fabc%2Ftasks%2Fdef%3Ftab%3Dnotes',
    );
  });

  test('does not redirect an unprotected path when no token, and skips the user query', async () => {
    mockExecuteGraphqlWithAuth.mockResolvedValue({ serverHealth: HEALTHY });

    const result = await loader(loaderArgs('http://localhost/auth'));

    expect(result).not.toBeInstanceOf(Response);
    assertIsData(result);
    const data = result;
    expect(data.user).toBeNull();
    // No token → userLoadOk is true (not an error, simply logged out).
    expect(data.userLoadOk).toBe(true);
    // Health is polled, but the `me` query is never attempted without a token.
    expect(mockExecuteGraphqlWithAuth).toHaveBeenCalledTimes(1);
    expect(mockExecuteGraphqlWithAuth).toHaveBeenCalledWith(
      expect.anything(),
      GetRootHealthDocument,
    );
  });

  test('does not consider a path protected when the prefix is only a partial segment match', async () => {
    mockExecuteGraphqlWithAuth.mockResolvedValue({ serverHealth: HEALTHY });

    // `/plansomething` shares a string prefix with `/plans` but is not protected.
    const result = await loader(loaderArgs('http://localhost/plansomething'));

    expect(result).not.toBeInstanceOf(Response);
  });

  test('loads the session user when a token is present', async () => {
    const user = { email: 'pilot@example.com', id: 'u1' };
    resolveHealthThenUser(user);

    const result = await loader(
      loaderArgs('http://localhost/dashboard', { cookie: COOKIE_WITH_TOKEN }),
    );

    expect(result).not.toBeInstanceOf(Response);
    assertIsData(result);
    const data = result;
    expect(data.user).toEqual(user);
    expect(data.userLoadOk).toBe(true);
    expect(data.serverHealth).toEqual(HEALTHY);
    expect(mockExecuteGraphqlWithAuth).toHaveBeenCalledWith(
      expect.anything(),
      GetMyUserDocument,
    );
    // `myPermissions` is loaded once here and read through `hasPermission`.
    expect(data.permissions).toEqual(['blog:draft']);
    // The default editor is loaded once here and provided to editor links.
    expect(data.defaultEditor).toBe(WorkspaceEditorId.Cursor);
  });

  test('returns an empty permission list when no token is present', async () => {
    mockExecuteGraphqlWithAuth.mockResolvedValue({ serverHealth: HEALTHY });

    const result = await loader(loaderArgs('http://localhost/auth'));

    assertIsData(result);
    expect(result.permissions).toEqual([]);
    expect(result.defaultEditor).toBeNull();
  });

  test('redirects a protected path to /auth when the token is present but `me` resolves null', async () => {
    resolveHealthThenUser(null);

    const result = await loader(
      loaderArgs('http://localhost/dashboard', { cookie: COOKIE_WITH_TOKEN }),
    );

    expect(result).toBeInstanceOf(Response);
    assertIsResponse(result);
    expect(result.headers.get('location')).toBe(
      '/auth?redirectUrl=%2Fdashboard',
    );
  });

  test('does not redirect an unprotected path when `me` resolves null', async () => {
    resolveHealthThenUser(null);

    const result = await loader(
      loaderArgs('http://localhost/', { cookie: COOKIE_WITH_TOKEN }),
    );

    expect(result).not.toBeInstanceOf(Response);
    assertIsData(result);
    const data = result;
    expect(data.user).toBeNull();
    expect(data.userLoadOk).toBe(true);
  });

  test('keeps the user logged in (no redirect) when the `me` query fails on a protected path', async () => {
    mockExecuteGraphqlWithAuth.mockImplementation(
      async (_request, document) => {
        if (document === GetRootHealthDocument) {
          return { serverHealth: HEALTHY };
        }
        throw new Error('me query failed');
      },
    );

    const result = await loader(
      loaderArgs('http://localhost/dashboard', { cookie: COOKIE_WITH_TOKEN }),
    );

    // A failed `me` is not the same as logged-out: userLoadOk is false, and the
    // loader must NOT redirect (it would otherwise bounce a real session on a blip).
    expect(result).not.toBeInstanceOf(Response);
    assertIsData(result);
    const data = result;
    expect(data.user).toBeNull();
    expect(data.userLoadOk).toBe(false);
    expect(data.rootLoaderFailure?.step).toBe('user');
    // The permissions probe soft-fails to [] and never becomes the failure.
    expect(data.permissions).toEqual([]);
  });

  test('redirects a protected path to /auth with redirectUrl, clearing the cookie, when the server rejects the token', async () => {
    mockExecuteGraphqlWithAuth.mockImplementation(
      async (_request, document) => {
        if (document === GetRootHealthDocument) {
          return { serverHealth: HEALTHY };
        }
        if (document === GetMyUserDocument) {
          throw new graphqlWithAuth.GraphqlAuthError(
            'GraphQL errors: Unauthorized',
            401,
          );
        }
        return {};
      },
    );

    const thrown = await loader(
      loaderArgs('http://localhost/dashboard', { cookie: COOKIE_WITH_TOKEN }),
    ).catch((caught: unknown) => caught);

    expect(thrown).toBeInstanceOf(Response);
    assertIsResponse(thrown);
    expect(thrown.headers.get('location')).toBe(
      '/auth?redirectUrl=%2Fdashboard',
    );
    expect(thrown.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  test('does not redirect an unprotected path when the server rejects the token', async () => {
    mockExecuteGraphqlWithAuth.mockImplementation(
      async (_request, document) => {
        if (document === GetRootHealthDocument) {
          return { serverHealth: HEALTHY };
        }
        if (document === GetMyUserDocument) {
          throw new graphqlWithAuth.GraphqlAuthError(
            'GraphQL errors: Unauthorized',
            401,
          );
        }
        return {};
      },
    );

    const result = await loader(
      loaderArgs('http://localhost/', { cookie: COOKIE_WITH_TOKEN }),
    );

    expect(result).not.toBeInstanceOf(Response);
    assertIsData(result);
    expect(result.userLoadOk).toBe(false);
    expect(result.rootLoaderFailure?.httpStatus).toBe(401);
  });

  test('records a health-step failure when the health query throws', async () => {
    mockExecuteGraphqlWithAuth.mockRejectedValue(new Error('health down'));

    const result = await loader(loaderArgs('http://localhost/auth'));

    expect(result).not.toBeInstanceOf(Response);
    assertIsData(result);
    const data = result;
    expect(data.rootLoaderFailure?.step).toBe('health');
    expect(data.serverHealth.api).not.toBe('healthy');
  });
});

const revalidateArgs = (
  formAction: string | undefined,
  formMethod: 'GET' | 'POST' | undefined,
): Parameters<typeof shouldRevalidate>[0] => {
  const url = new URL('http://localhost/plans');

  return {
    currentParams: {},
    currentUrl: url,
    defaultShouldRevalidate: true,
    formAction,
    formMethod,
    nextParams: {},
    nextUrl: url,
  };
};

describe('root shouldRevalidate', () => {
  test('stays put for a plain navigation', () => {
    expect(shouldRevalidate(revalidateArgs(undefined, undefined))).toBe(false);
  });

  test('stays put for a submission to any other route', () => {
    expect(
      shouldRevalidate(revalidateArgs('/settings/workspace', 'POST')),
    ).toBe(false);
  });

  test('reloads after a save on the preferences route', () => {
    // The default editor lives in root loader data; without this, editor links
    // would keep the old editor until a full reload.
    expect(
      shouldRevalidate(revalidateArgs('/settings/preferences', 'POST')),
    ).toBe(true);
  });
});

describe('root shouldRevalidate home composer cache invalidation', () => {
  const COMPOSER: HomeComposerData = {
    agentRuntimes: {},
    defaultAgent: null,
    models: [
      {
        description: 'ollama',
        groupId: 'openai:ollama',
        id: 'http://localhost:11434/v1::llama3',
        label: 'llama3',
      },
    ],
    personas: [],
    repositories: [],
  };

  beforeEach(() => {
    writeHomeComposerCache(COMPOSER);
  });

  afterEach(() => {
    clearHomeComposerCache();
  });

  test('keeps the cache for a plain navigation', () => {
    shouldRevalidate(revalidateArgs(undefined, undefined));

    expect(readHomeComposerCache()).toEqual(COMPOSER);
  });

  test('keeps the cache for a chat turn or conversation-list edit', () => {
    shouldRevalidate(revalidateArgs('/resources/conversation-stream', 'POST'));
    shouldRevalidate(revalidateArgs('/resources/agent-conversations', 'POST'));

    expect(readHomeComposerCache()).toEqual(COMPOSER);
  });

  test('drops the cache after a repository edit on another route', () => {
    shouldRevalidate(revalidateArgs('/settings/repositories?index', 'POST'));

    expect(readHomeComposerCache()).toBeNull();
  });

  test('drops the cache after a persona edit on another route', () => {
    shouldRevalidate(revalidateArgs('/personas/abc', 'POST'));

    expect(readHomeComposerCache()).toBeNull();
  });
});
