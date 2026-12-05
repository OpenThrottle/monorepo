import { mkdir } from 'node:fs/promises';

import type { UiServerController } from '@openthrottle/openthrottle-agentic-loop';
import {
  createPlaywrightUiSignIn,
  createUiServerController,
  nodeResolverFs,
  probeUrl,
  resolveUiPort,
  systemUiClock,
  UI_READY_TIMEOUT_MS,
} from '@openthrottle/openthrottle-agentic-loop';

import { branchAddsMigration } from './orchestrator/orchestrator.utils.ts';
import type { OtLoopUiServerOptions } from './ot-loop.types.ts';

/**
 * @description The lazily booted UI server (§ 14) over this run's ports, or `undefined` when the
 * repo declares no `uiVerification` (every `ui:` task is then `unavailable`). Nothing boots here:
 * the first task with a `ui:` line does, and the orchestrator's `finally` tears it down.
 */
export const createOtLoopUiServer = (
  options: OtLoopUiServerOptions,
): UiServerController | undefined => {
  const { baseBranch, config, cwd, runCommand, runCommands, say, signal } =
    options;

  if (config === undefined) {
    return undefined;
  }

  // `serve.stop` must run after a cancel too, so it never sees the run's abort signal.
  const stopSignal = new AbortController().signal;

  return createUiServerController({
    config,
    ports: {
      branchAddsMigration: (migrationsGlob) => {
        return branchAddsMigration({
          baseBranch,
          cwd,
          migrationsGlob,
          runCommand,
        });
      },
      clock: systemUiClock,
      ensureDir: async (path) => {
        await mkdir(path, { recursive: true });
      },
      probe: probeUrl,
      resolveUiPort: () => {
        return resolveUiPort({
          fs: nodeResolverFs,
          sources: config.uiPort?.sources ?? [],
          worktreeRoot: cwd,
        });
      },
      runStart: (commands) => {
        return runCommands({ commands, signal });
      },
      runStop: (commands) => {
        return runCommands({ commands, signal: stopSignal });
      },
      say,
      signIn: createPlaywrightUiSignIn(process.env),
    },
    readyTimeoutMs: UI_READY_TIMEOUT_MS,
    signal,
    worktreeRoot: cwd,
  });
};
