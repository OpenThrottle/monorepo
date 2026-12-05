import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ResolverFs } from '../../types/validation.ts';
import {
  createPlaywrightUiSignIn,
  isOnAuthRoute,
  probeUrl,
  resolveUiPort,
} from '../node-adapters.ts';

const listen = async (server: Server): Promise<string> => {
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();

  if (address === null || typeof address === 'string') {
    throw new Error('the stub server has no port');
  }

  return `http://127.0.0.1:${address.port}`;
};

const makeFs = (files: Record<string, string>): ResolverFs => {
  return {
    exists: (path) => Promise.resolve(path in files),
    readFile: (path) => Promise.resolve(files[path]),
  };
};

describe('resolveUiPort', () => {
  const SOURCES = [
    { file: '.env', key: 'APP_PORT' },
    { file: '.ports', key: 'PORT_BASE' },
  ];

  it('reads the first source', async () => {
    const port = await resolveUiPort({
      fs: makeFs({
        '/wt/.env': `A=1\nAPP_PORT=7460\nOTHER=7461\n`,
        '/wt/.ports': 'PORT_BASE=7470\n',
      }),
      sources: SOURCES,
      worktreeRoot: '/wt',
    });

    expect(port).toBe(7460);
  });

  it('falls back to a later source', async () => {
    const port = await resolveUiPort({
      fs: makeFs({ '/wt/.ports': 'PORT_BASE=7470\n' }),
      sources: SOURCES,
      worktreeRoot: '/wt',
    });

    expect(port).toBe(7470);
  });

  it('reads a quoted value', async () => {
    const port = await resolveUiPort({
      fs: makeFs({ '/wt/.env': `APP_PORT="7480"\n` }),
      sources: SOURCES,
      worktreeRoot: '/wt',
    });

    expect(port).toBe(7480);
  });

  it('is undefined when nothing says', async () => {
    expect(
      await resolveUiPort({
        fs: makeFs({}),
        sources: SOURCES,
        worktreeRoot: '/wt',
      }),
    ).toBeUndefined();
  });

  it('is undefined with no sources', async () => {
    expect(
      await resolveUiPort({
        fs: makeFs({ '/wt/.env': 'APP_PORT=7460\n' }),
        sources: [],
        worktreeRoot: '/wt',
      }),
    ).toBeUndefined();
  });

  it('refuses a source that escapes the worktree', async () => {
    const port = await resolveUiPort({
      fs: makeFs({ '/other/.env': 'APP_PORT=7460\n' }),
      sources: [{ file: '../other/.env', key: 'APP_PORT' }],
      worktreeRoot: '/wt',
    });

    expect(port).toBeUndefined();
  });

  it('refuses an absolute source path', async () => {
    const port = await resolveUiPort({
      fs: makeFs({ '/etc/ports': 'APP_PORT=7460\n' }),
      sources: [{ file: '/etc/ports', key: 'APP_PORT' }],
      worktreeRoot: '/wt',
    });

    expect(port).toBeUndefined();
  });
});

describe('isOnAuthRoute', () => {
  it('matches the sign-in route and anything under it', () => {
    expect(isOnAuthRoute('http://x/auth?redirectUrl=%2Fevals', '/auth')).toBe(
      true,
    );
    expect(isOnAuthRoute('http://x/auth/step', '/auth')).toBe(true);
  });

  it('does not match another route, even one sharing the prefix', () => {
    expect(isOnAuthRoute('http://x/dashboard', '/auth')).toBe(false);
    expect(isOnAuthRoute('http://x/authors', '/auth')).toBe(false);
  });

  it('counts an unparsable url as still signing in', () => {
    expect(isOnAuthRoute('not a url', '/auth')).toBe(true);
  });
});

describe('createPlaywrightUiSignIn without credentials', () => {
  it('reports no_credentials without launching a browser', async () => {
    const signIn = createPlaywrightUiSignIn({});

    expect(
      await signIn({
        authPath: '/auth',
        baseUrl: 'http://127.0.0.1:1',
        storageStatePath: '/nowhere/state.json',
      }),
    ).toEqual({ kind: 'no_credentials' });
  });

  it('never falls back to the admin login: only the read-only UI user signs in', async () => {
    const signIn = createPlaywrightUiSignIn({
      OPENTHROTTLE_BOOTSTRAP_USER_EMAIL: 'developer@openthrottle.ai',
      OPENTHROTTLE_BOOTSTRAP_USER_PASSWORD: 'admin-secret',
    });

    expect(
      await signIn({
        authPath: '/auth',
        baseUrl: 'http://127.0.0.1:1',
        storageStatePath: '/nowhere/state.json',
      }),
    ).toEqual({ kind: 'no_credentials' });
  });

  it('treats a blank password as missing', async () => {
    const signIn = createPlaywrightUiSignIn({
      OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD: '  ',
    });

    expect(
      (
        await signIn({
          authPath: '/auth',
          baseUrl: 'http://127.0.0.1:1',
          storageStatePath: '/nowhere/state.json',
        })
      ).kind,
    ).toBe('no_credentials');
  });
});

const hasChromium = existsSync(chromium.executablePath());
const PAGE = `<!doctype html><title>auth</title>
  <form method="POST" action="/auth">
    <label for="e">Email</label><input id="e" name="email" type="email">
    <label for="p">Password</label><input id="p" name="password" type="password">
    <button type="submit">Sign in</button>
  </form>`;

describe.skipIf(!hasChromium)(
  'createPlaywrightUiSignIn (needs Chromium)',
  () => {
    let server: Server;
    let baseUrl = '';
    let workDir = '';

    beforeAll(async () => {
      workDir = await mkdtemp(join(tmpdir(), 'ui-signin-'));
      server = createServer((request, response) => {
        if (request.method === 'POST') {
          let body = '';

          request.on('data', (chunk: Buffer) => {
            body += chunk.toString();
          });
          request.on('end', () => {
            // The read-only UI user's default email (UI_DEFAULT_EMAIL), form-encoded.
            const ok =
              body.includes('email=ui-verify%40openthrottle.ai') &&
              body.includes('password=s3cret');

            response.writeHead(303, {
              location: ok ? '/dashboard' : '/auth?error=1',
              ...(ok ? { 'set-cookie': 'session=abc; Path=/' } : {}),
            });
            response.end();
          });

          return;
        }

        response.writeHead(200, { 'content-type': 'text/html' });
        response.end(
          request.url?.startsWith('/dashboard') ? '<h1>hi</h1>' : PAGE,
        );
      });
      baseUrl = await listen(server);
    });

    afterAll(async () => {
      server.close();
      await rm(workDir, { force: true, recursive: true });
    });

    it('signs in as the read-only UI user and writes a storage state holding the session', async () => {
      const statePath = join(workDir, 'ui', 'storage-state.json');
      const signIn = createPlaywrightUiSignIn({
        OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD: 's3cret',
      });
      const result = await signIn({
        authPath: '/auth',
        baseUrl,
        storageStatePath: statePath,
      });

      expect(result).toEqual({ kind: 'ok' });
      expect(await readFile(statePath, 'utf8')).toContain('session');
    });

    it('fails, writing no state, when the form rejects the password', async () => {
      const statePath = join(workDir, 'bad', 'storage-state.json');
      const signIn = createPlaywrightUiSignIn(
        { OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD: 'wrong' },
        3_000,
      );
      const result = await signIn({
        authPath: '/auth',
        baseUrl,
        storageStatePath: statePath,
      });

      expect(result).toEqual({
        kind: 'failed',
        reason: 'still on the sign-in page',
      });
      expect(existsSync(statePath)).toBe(false);
    });
  },
);

describe('probeUrl', () => {
  let server: Server;
  let origin = '';

  beforeAll(async () => {
    server = createServer((request, response) => {
      response.writeHead(request.url === '/down' ? 503 : 302, {
        location: '/auth',
      });
      response.end();
    });
    origin = await listen(server);
  });

  afterAll(() => {
    server.close();
  });

  it('reports the status without following a redirect', async () => {
    expect(await probeUrl(`${origin}/`)).toBe(302);
    expect(await probeUrl(`${origin}/down`)).toBe(503);
  });

  it('is undefined when nothing listens', async () => {
    expect(await probeUrl('http://127.0.0.1:1/')).toBeUndefined();
  });
});
