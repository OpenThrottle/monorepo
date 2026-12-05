import { describe, expect, it } from 'vitest';

import { UI_NO_CREDENTIALS_REASON } from '../../data/ui-verification.ts';
import type {
  UiServerControllerOptions,
  UiServerPorts,
  UiSignInResult,
  UiVerificationConfig,
} from '../../types/ui-verification.ts';
import type { CommandSequenceResult } from '../../types/validation.ts';
import { createUiServerController } from '../createUiServerController.ts';

const GREEN: CommandSequenceResult = { kind: 'green' };
const CONFIG: UiVerificationConfig = {
  auth: { kind: 'form', path: '/auth' },
  baseUrl: 'http://localhost:{uiPort}',
  migrationsGlob: 'databases/*/migrations/**',
  readyPath: '/',
  serve: {
    isolate: 'pnpm worktree:db isolate',
    start: ['start server', 'start ui'],
    stop: ['stop all'],
  },
  uiPort: { sources: [{ file: '.env', key: 'APP_PORT' }] },
  verifyCommand: 'pnpm run ui:verify --',
};
const UI_TASK = { id: 't1', requirements: ['ui: /evals renders'] };
const PLAIN_TASK = { id: 't2', requirements: ['tests pass'] };

interface Harness {
  readonly abort: AbortController;
  readonly calls: string[];
  readonly controller: ReturnType<typeof createUiServerController>;
  readonly said: string[];
}

interface HarnessOptions {
  readonly addsMigration?: boolean;
  readonly config?: UiVerificationConfig;
  readonly isolate?: CommandSequenceResult;
  readonly probes?: readonly (number | undefined)[];
  readonly signIn?: UiSignInResult;
  readonly start?: CommandSequenceResult;
  readonly stop?: CommandSequenceResult | 'throw';
  readonly uiPort?: number | undefined;
}

const makeHarness = (options: HarnessOptions = {}): Harness => {
  const abort = new AbortController();
  const calls: string[] = [];
  const said: string[] = [];
  const probes = [...(options.probes ?? [200])];
  let now = 0;
  const ports: UiServerPorts = {
    branchAddsMigration: () => {
      calls.push('migration-check');

      return Promise.resolve(options.addsMigration ?? false);
    },
    clock: {
      now: () => now,
      sleep: (ms) => {
        now += ms;

        return Promise.resolve();
      },
    },
    ensureDir: (path) => {
      calls.push(`mkdir:${path}`);

      return Promise.resolve();
    },
    probe: (url) => {
      calls.push(`probe:${url}`);

      return Promise.resolve(probes.length > 1 ? probes.shift() : probes[0]);
    },
    resolveUiPort: () => {
      return Promise.resolve('uiPort' in options ? options.uiPort : 7460);
    },
    runStart: (commands) => {
      calls.push(`start:${commands.join('|')}`);

      return Promise.resolve(
        commands[0] === 'pnpm worktree:db isolate'
          ? (options.isolate ?? GREEN)
          : (options.start ?? GREEN),
      );
    },
    runStop: (commands) => {
      calls.push(`stop:${commands.join('|')}`);

      return options.stop === 'throw'
        ? Promise.reject(new Error('stop blew up'))
        : Promise.resolve(options.stop ?? GREEN);
    },
    say: (message) => {
      said.push(message);
    },
    signIn: (input) => {
      calls.push(`signin:${input.baseUrl}${input.authPath}`);

      return Promise.resolve(options.signIn ?? { kind: 'ok' });
    },
  };
  const controllerOptions: UiServerControllerOptions = {
    config: options.config ?? CONFIG,
    ports,
    readyTimeoutMs: 5_000,
    signal: abort.signal,
    worktreeRoot: '/wt',
  };

  return {
    abort,
    calls,
    controller: createUiServerController(controllerOptions),
    said,
  };
};

describe('createUiServerController', () => {
  describe('a task with no ui: line', () => {
    it('never boots and reports none', async () => {
      const harness = makeHarness();

      expect(await harness.controller.verificationFor(PLAIN_TASK)).toEqual({
        kind: 'none',
      });
      expect(harness.calls).toEqual([]);
    });

    it('teardown is a no-op when boot never began', async () => {
      const harness = makeHarness();

      await harness.controller.teardown();

      expect(harness.calls).toEqual([]);
    });
  });

  describe('a successful boot', () => {
    it('starts, probes the resolved url, signs in and narrates', async () => {
      const harness = makeHarness();
      const verification = await harness.controller.verificationFor(UI_TASK);

      expect(verification).toEqual({
        baseUrl: 'http://localhost:7460',
        evidenceDir: '/wt/.ot-loop/evidence/t1',
        evidenceRelativeDir: '.ot-loop/evidence/t1',
        kind: 'available',
        storageStatePath: '/wt/.ot-loop/ui/storage-state.json',
        verifyCommand: 'pnpm run ui:verify --',
      });
      expect(harness.calls).toEqual([
        'migration-check',
        'start:start server|start ui',
        'probe:http://localhost:7460/',
        'signin:http://localhost:7460/auth',
        'mkdir:/wt/.ot-loop/evidence/t1',
      ]);
      expect(harness.said).toEqual([
        'ui server ready at http://localhost:7460',
      ]);
    });

    it('skips sign-in for auth none and has no storage state', async () => {
      const harness = makeHarness({
        config: { ...CONFIG, auth: { kind: 'none' } },
      });
      const verification = await harness.controller.verificationFor(UI_TASK);

      expect(verification).toMatchObject({
        kind: 'available',
        storageStatePath: undefined,
      });
      expect(harness.calls.some((call) => call.startsWith('signin'))).toBe(
        false,
      );
    });

    it('waits through 5xx and silence until the server answers', async () => {
      const harness = makeHarness({ probes: [undefined, 503, 302] });
      const verification = await harness.controller.verificationFor(UI_TASK);

      expect(verification.kind).toBe('available');
      expect(
        harness.calls.filter((call) => call.startsWith('probe')),
      ).toHaveLength(3);
    });

    it('boots once and reuses the outcome for later tasks', async () => {
      const harness = makeHarness();
      const second = { id: 't3', requirements: ['ui: /other'] };
      const [first, again] = await Promise.all([
        harness.controller.verificationFor(UI_TASK),
        harness.controller.verificationFor(second),
      ]);

      expect(first.kind).toBe('available');
      expect(again).toMatchObject({
        evidenceDir: '/wt/.ot-loop/evidence/t3',
        evidenceRelativeDir: '.ot-loop/evidence/t3',
        kind: 'available',
      });
      expect(
        harness.calls.filter((call) => call.startsWith('start:')),
      ).toHaveLength(1);
      expect(await harness.controller.verificationFor(PLAIN_TASK)).toEqual({
        kind: 'none',
      });
    });
  });

  describe('a migration added on the branch', () => {
    it('isolates the database before the start commands', async () => {
      const harness = makeHarness({ addsMigration: true });

      await harness.controller.verificationFor(UI_TASK);

      expect(harness.calls.slice(0, 3)).toEqual([
        'migration-check',
        'start:pnpm worktree:db isolate',
        'start:start server|start ui',
      ]);
    });

    it('is unavailable when isolating fails', async () => {
      const harness = makeHarness({
        addsMigration: true,
        isolate: {
          command: 'pnpm worktree:db isolate',
          exitCode: 1,
          kind: 'red',
          tail: '',
        },
      });
      const verification = await harness.controller.verificationFor(UI_TASK);

      expect(verification.kind).toBe('unavailable');
      expect(harness.calls.some((call) => call.includes('start server'))).toBe(
        false,
      );
    });
  });

  describe('a repo without isolation config', () => {
    it.each([
      [
        'serve.isolate',
        { ...CONFIG, serve: { ...CONFIG.serve, isolate: undefined } },
      ],
      ['migrationsGlob', { ...CONFIG, migrationsGlob: undefined }],
    ])(
      'never checks for or isolates on a migration without %s',
      async (_name, config) => {
        const harness = makeHarness({ addsMigration: true, config });

        await harness.controller.verificationFor(UI_TASK);

        expect(
          harness.calls.filter((call) => {
            return call === 'migration-check' || call.startsWith('start:');
          }),
        ).toEqual(['start:start server|start ui']);
      },
    );

    it('carries verifyCommand (or its absence) to the worker', async () => {
      const withCommand = makeHarness();
      const without = makeHarness({
        config: { ...CONFIG, verifyCommand: undefined },
      });

      expect(
        await withCommand.controller.verificationFor(UI_TASK),
      ).toMatchObject({ verifyCommand: 'pnpm run ui:verify --' });
      expect(await without.controller.verificationFor(UI_TASK)).toMatchObject({
        verifyCommand: undefined,
      });
    });
  });

  describe('failures never fail the run', () => {
    it('is unavailable when a start command fails', async () => {
      const harness = makeHarness({
        start: { command: 'start ui', exitCode: 2, kind: 'red', tail: '' },
      });

      expect(await harness.controller.verificationFor(UI_TASK)).toEqual({
        kind: 'unavailable',
        reason: 'the ui server did not start: `start ui` exited 2',
      });
      expect(harness.said[0]).toContain('ui verification unavailable');
    });

    it('is unavailable when the ready probe times out', async () => {
      const harness = makeHarness({ probes: [503] });
      const verification = await harness.controller.verificationFor(UI_TASK);

      expect(verification).toEqual({
        kind: 'unavailable',
        reason: 'http://localhost:7460/ did not answer within 5s',
      });
    });

    it('is unavailable when sign-in fails', async () => {
      const harness = makeHarness({
        signIn: { kind: 'failed', reason: 'still on the sign-in page' },
      });

      expect(await harness.controller.verificationFor(UI_TASK)).toEqual({
        kind: 'unavailable',
        reason: 'sign-in failed: still on the sign-in page',
      });
    });

    it('is unavailable without credentials', async () => {
      const harness = makeHarness({ signIn: { kind: 'no_credentials' } });

      expect(await harness.controller.verificationFor(UI_TASK)).toEqual({
        kind: 'unavailable',
        reason: UI_NO_CREDENTIALS_REASON,
      });
      expect(UI_NO_CREDENTIALS_REASON).toContain(
        'OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD',
      );
    });

    it('is unavailable when the ui port cannot be resolved', async () => {
      const harness = makeHarness({ uiPort: undefined });
      const verification = await harness.controller.verificationFor(UI_TASK);

      expect(verification.kind).toBe('unavailable');
      expect(harness.calls.some((call) => call.startsWith('start:'))).toBe(
        false,
      );
    });

    it('says uiPort is not configured when baseUrl needs it and it is absent', async () => {
      const harness = makeHarness({
        config: { ...CONFIG, uiPort: undefined },
      });

      expect(await harness.controller.verificationFor(UI_TASK)).toEqual({
        kind: 'unavailable',
        reason: expect.stringContaining('uiVerification.uiPort'),
      });
      expect(harness.calls.some((call) => call.startsWith('start:'))).toBe(
        false,
      );
    });

    it('needs no uiPort when baseUrl has no placeholder', async () => {
      const harness = makeHarness({
        config: {
          ...CONFIG,
          baseUrl: 'http://localhost:3000',
          uiPort: undefined,
        },
      });
      const verification = await harness.controller.verificationFor(UI_TASK);

      expect(verification).toMatchObject({
        baseUrl: 'http://localhost:3000',
        kind: 'available',
      });
    });

    it('is unavailable when the run is cancelled mid-boot', async () => {
      const harness = makeHarness({ probes: [undefined] });

      harness.abort.abort();

      expect(await harness.controller.verificationFor(UI_TASK)).toMatchObject({
        kind: 'unavailable',
      });
    });

    it('never re-boots after a failure within the run', async () => {
      const harness = makeHarness({ signIn: { kind: 'no_credentials' } });

      await harness.controller.verificationFor(UI_TASK);
      await harness.controller.verificationFor({
        id: 't9',
        requirements: ['ui: /again'],
      });

      expect(
        harness.calls.filter((call) => call.startsWith('start:')),
      ).toHaveLength(1);
    });
  });

  describe('teardown', () => {
    it('stops the server once after a boot, however often it is called', async () => {
      const harness = makeHarness();

      await harness.controller.verificationFor(UI_TASK);
      await harness.controller.teardown();
      await harness.controller.teardown();

      expect(harness.calls.filter((call) => call.startsWith('stop:'))).toEqual([
        'stop:stop all',
      ]);
    });

    it('stops after a failed boot too, and after a cancel', async () => {
      const harness = makeHarness({ signIn: { kind: 'no_credentials' } });

      await harness.controller.verificationFor(UI_TASK);
      harness.abort.abort();
      await harness.controller.teardown();

      expect(harness.calls).toContain('stop:stop all');
    });

    it('narrates a failing stop instead of throwing', async () => {
      const harness = makeHarness({
        stop: { command: 'stop all', exitCode: 1, kind: 'red', tail: '' },
      });

      await harness.controller.verificationFor(UI_TASK);
      await expect(harness.controller.teardown()).resolves.toBeUndefined();

      expect(harness.said.at(-1)).toContain('stopping the ui server failed');
    });

    it('narrates a throwing stop instead of throwing', async () => {
      const harness = makeHarness({ stop: 'throw' });

      await harness.controller.verificationFor(UI_TASK);
      await expect(harness.controller.teardown()).resolves.toBeUndefined();

      expect(harness.said.at(-1)).toContain('stop blew up');
    });
  });
});
