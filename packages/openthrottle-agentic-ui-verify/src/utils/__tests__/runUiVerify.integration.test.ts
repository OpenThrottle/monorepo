import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { UiVerifyOptions } from '../args.ts';
import { runUiVerify } from '../runUiVerify.ts';

const PAGES = new Map<string, string>([
  [
    '/ok',
    `<!doctype html><title>ok</title><h1 data-testid="Hello">Hello there</h1>
     <script>console.error('seeded console error')</script>`,
  ],
  [
    '/throws',
    `<!doctype html><title>throws</title><p>bad</p>
     <script>setTimeout(() => { throw new Error('seeded uncaught') }, 0)</script>`,
  ],
]);

// Skip, rather than fail, where no Chromium is installed (`pnpm exec playwright install chromium`).
const hasChromium = existsSync(chromium.executablePath());

describe.skipIf(!hasChromium)('runUiVerify (needs Chromium)', () => {
  let server: Server;
  let baseUrl = '';
  let workDir = '';

  beforeAll(async () => {
    workDir = mkdtempSync(join(tmpdir(), 'ui-verify-'));
    server = createServer((request, response) => {
      if (request.url === '/guarded') {
        response.writeHead(302, { location: '/ok' });
        response.end();

        return;
      }

      const body = PAGES.get(request.url ?? '');

      response.writeHead(body === undefined ? 404 : 200, {
        'content-type': 'text/html',
      });
      response.end(body ?? 'missing');
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address: AddressInfo | string | null = server.address();

    if (address === null || typeof address === 'string') {
      throw new Error('no ephemeral port');
    }

    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
    rmSync(workDir, { force: true, recursive: true });
  });

  const options = (overrides: Partial<UiVerifyOptions>): UiVerifyOptions => {
    return {
      allowRedirect: false,
      baseUrl,
      colorScheme: undefined,
      expectations: [],
      outDir: 'evidence',
      paths: ['/ok', '/throws'],
      storageState: undefined,
      timeoutMs: 15_000,
      viewport: 'desktop',
      ...overrides,
    };
  };

  it('reports console errors, page errors, expectations and screenshots', async () => {
    const result = await runUiVerify(
      options({
        expectations: [
          { kind: 'testid', value: 'Hello' },
          { kind: 'text', value: 'Hello there' },
          { kind: 'testid', value: 'Missing' },
        ],
      }),
      workDir,
    );

    expect(result.kind).toBe('ok');

    if (result.kind !== 'ok') {
      return;
    }

    const [ok, throws] = result.report.paths;

    expect(result.report.passed).toBe(false);
    expect(ok?.httpStatus).toBe(200);
    expect(ok?.consoleErrors.join('\n')).toContain('seeded console error');
    expect(ok?.pageErrors).toEqual([]);
    expect(ok?.expectations.map((e) => e.passed)).toEqual([true, true, false]);
    expect(ok?.passed).toBe(false);
    expect(ok?.screenshot).toBe(join('evidence', 'ok.png'));
    expect(throws?.pageErrors.join('\n')).toContain('seeded uncaught');
    expect(throws?.passed).toBe(false);
    expect(existsSync(join(workDir, 'evidence', 'throws.png'))).toBe(true);

    const written: unknown = JSON.parse(
      readFileSync(join(workDir, 'evidence', 'report.json'), 'utf8'),
    );

    expect(written).toEqual(JSON.parse(JSON.stringify(result.report)));
  }, 60_000);

  it('passes a clean path with met expectations', async () => {
    const result = await runUiVerify(
      options({
        expectations: [{ kind: 'testid', value: 'Hello' }],
        outDir: 'evidence-clean',
        paths: ['/ok'],
      }),
      workDir,
    );

    expect(result).toMatchObject({ kind: 'ok', report: { passed: true } });
  }, 60_000);

  it('fails a path that redirects away, unless redirects are allowed', async () => {
    const strict = await runUiVerify(
      options({
        expectations: [{ kind: 'testid', value: 'Hello' }],
        outDir: 'evidence-redirect',
        paths: ['/guarded'],
      }),
      workDir,
    );

    expect(strict).toMatchObject({
      kind: 'ok',
      report: { passed: false, paths: [{ redirected: true }] },
    });

    if (strict.kind === 'ok') {
      expect(strict.report.paths[0]?.finalUrl).toBe(`${baseUrl}/ok`);
    }

    const lenient = await runUiVerify(
      options({
        allowRedirect: true,
        expectations: [{ kind: 'testid', value: 'Hello' }],
        outDir: 'evidence-redirect-allowed',
        paths: ['/guarded'],
      }),
      workDir,
    );

    expect(lenient).toMatchObject({ kind: 'ok', report: { passed: true } });
  }, 60_000);

  it('errors on a missing storage state file', async () => {
    const result = await runUiVerify(
      options({ storageState: 'nope.json' }),
      workDir,
    );

    expect(result.kind).toBe('usage-error');
  });
});
