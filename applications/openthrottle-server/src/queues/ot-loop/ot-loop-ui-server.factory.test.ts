import { asMock } from '@openthrottle/nestjs-testing';
import type {
  CommandSequenceResult,
  UiServerControllerOptions,
  UiVerificationConfig,
} from '@openthrottle/openthrottle-agentic-loop';
import { createUiServerController } from '@openthrottle/openthrottle-agentic-loop';
import type { PlanRunCommandRunner } from '@openthrottle/openthrottle-agentic-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { branchAddsMigration } from './orchestrator/orchestrator.utils.ts';
import type { OtLoopUiServerOptions } from './ot-loop.types.ts';
import { createOtLoopUiServer } from './ot-loop-ui-server.factory.ts';

vi.mock('@openthrottle/openthrottle-agentic-loop', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@openthrottle/openthrottle-agentic-loop')
    >();

  return {
    ...actual,
    createUiServerController: vi.fn(() => ({
      teardown: vi.fn(),
      verificationFor: vi.fn(),
    })),
  };
});

vi.mock('./orchestrator/orchestrator.utils.ts', () => ({
  branchAddsMigration: vi.fn(async () => true),
}));

const CONFIG: UiVerificationConfig = {
  auth: { kind: 'none' },
  baseUrl: 'http://localhost:{uiPort}',
  migrationsGlob: 'databases/**/migrations/*.sql',
  readyPath: '/',
  serve: { isolate: undefined, start: ['start'], stop: ['stop'] },
  uiPort: { sources: [{ file: '.env', key: 'APP_PORT' }] },
  verifyCommand: undefined,
};

const GREEN: CommandSequenceResult = { kind: 'green' };

const buildOptions = (
  overrides: Partial<OtLoopUiServerOptions>,
): OtLoopUiServerOptions => {
  return {
    baseBranch: 'main',
    config: CONFIG,
    cwd: '/work',
    runCommand: asMock<PlanRunCommandRunner>(vi.fn()),
    runCommands: vi.fn(async () => GREEN),
    say: vi.fn(),
    signal: new AbortController().signal,
    ...overrides,
  };
};

const capturedOptions = (): UiServerControllerOptions => {
  const [options] = vi.mocked(createUiServerController).mock.calls[0] ?? [];

  if (options === undefined) {
    throw new Error('createUiServerController was not called');
  }

  return options;
};

describe('createOtLoopUiServer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns undefined when the repo declares no uiVerification', () => {
    expect(
      createOtLoopUiServer(buildOptions({ config: undefined })),
    ).toBeUndefined();
    expect(createUiServerController).not.toHaveBeenCalled();
  });

  it('hands the configured migrations glob to branchAddsMigration', async () => {
    const runCommand = asMock<PlanRunCommandRunner>(vi.fn());

    createOtLoopUiServer(buildOptions({ runCommand }));

    await expect(
      capturedOptions().ports.branchAddsMigration('custom/**/*.sql'),
    ).resolves.toBe(true);
    expect(branchAddsMigration).toHaveBeenCalledWith({
      baseBranch: 'main',
      cwd: '/work',
      migrationsGlob: 'custom/**/*.sql',
      runCommand,
    });
  });

  it('gives runStop a signal that aborting the run does not abort', async () => {
    const runController = new AbortController();
    const runCommands = vi.fn(
      async (_input: {
        readonly commands: readonly string[];
        readonly signal: AbortSignal;
      }) => GREEN,
    );

    createOtLoopUiServer(
      buildOptions({ runCommands, signal: runController.signal }),
    );
    runController.abort();

    const { ports } = capturedOptions();

    await ports.runStart(['start']);
    await ports.runStop(['stop']);

    expect(runCommands).toHaveBeenNthCalledWith(1, {
      commands: ['start'],
      signal: runController.signal,
    });

    const stopSignal = runCommands.mock.calls[1]?.[0].signal;

    expect(stopSignal).toBeDefined();
    expect(stopSignal).not.toBe(runController.signal);
    expect(stopSignal?.aborted).toBe(false);
  });
});
