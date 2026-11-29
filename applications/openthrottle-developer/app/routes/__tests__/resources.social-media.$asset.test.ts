// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createTestRouterContext } from '@openthrottle/react-router-testing';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

import type { Route } from '@/app/routes/+types/resources.social-media.$asset';

vi.mock('@openthrottle/react-router-graphql', () => ({
  getRequestAuthToken: (request: Request) => {
    return request.headers.get('cookie')?.includes('token') ? 'secret' : null;
  },
}));

const { loader } = await import('../resources.social-media.$asset');

const HASH = 'cd34'.repeat(16);
const BYTES = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

const buildArgs = (
  asset: string,
  headers: Record<string, string> = { cookie: 'token=1' },
): Route.LoaderArgs => {
  const request = new Request(
    `http://localhost/resources/social-media/${asset}`,
    { headers },
  );

  return {
    context: createTestRouterContext(),
    params: { asset },
    pattern: '/resources/social-media/:asset',
    request,
    url: new URL(request.url),
  };
};

describe('routes/resources.social-media.$asset loader', () => {
  let home = '';

  beforeAll(async () => {
    home = await mkdtemp(join(tmpdir(), 'social-home-'));
    await mkdir(join(home, '.openthrottle', 'social-media'), {
      recursive: true,
    });
    await writeFile(
      join(home, '.openthrottle', 'social-media', `${HASH}.png`),
      BYTES,
    );
    vi.stubEnv('HOME', home);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await rm(home, { force: true, recursive: true });
  });

  test('refuses a request without a session', async () => {
    const response = await loader(buildArgs(`${HASH}.png`, {}));

    expect(response.status).toBe(401);
  });

  test('serves a present asset as image/png', async () => {
    const response = await loader(buildArgs(`${HASH}.png`));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
  });

  test('answers 400 for a malformed hash', async () => {
    const response = await loader(buildArgs('not-a-hash.png'));

    expect(response.status).toBe(400);
  });

  test('answers 400 for an extension outside the allow-list', async () => {
    const response = await loader(buildArgs(`${HASH}.svg`));

    expect(response.status).toBe(400);
  });

  test('answers 404 when the file is not on this machine', async () => {
    const response = await loader(buildArgs(`${'0'.repeat(64)}.png`));

    expect(response.status).toBe(404);
  });

  test('answers a Range request with 206', async () => {
    const response = await loader(
      buildArgs(`${HASH}.png`, { cookie: 'token=1', range: 'bytes=0-3' }),
    );

    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe('bytes 0-3/8');
  });
});
