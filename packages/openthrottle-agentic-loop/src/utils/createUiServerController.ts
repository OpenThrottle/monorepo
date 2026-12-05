import { join } from 'node:path';

import { toErrorMessage, trimEndChars } from '@openthrottle/nodejs-utils';

import {
  UI_EVIDENCE_RELATIVE_DIR,
  UI_NO_CREDENTIALS_REASON,
  UI_PORT_PLACEHOLDER,
  UI_READY_POLL_INTERVAL_MS,
  UI_STORAGE_STATE_RELATIVE_PATH,
} from '../data/ui-verification.ts';
import type {
  UiServerAvailability,
  UiServerController,
  UiServerControllerOptions,
  UiServerState,
} from '../types/ui-verification.ts';
import type { CommandSequenceResult } from '../types/validation.ts';
import { getUiRequirements } from './ui-verification.ts';

/** @description The two states a boot ends in. */
type BootOutcome = Extract<UiServerState, { kind: 'ready' | 'unavailable' }>;

const unavailable = (reason: string): BootOutcome => {
  return { kind: 'unavailable', reason };
};

const describeFailure = (
  result: Exclude<CommandSequenceResult, { kind: 'green' }>,
): string => {
  if (result.kind === 'aborted') {
    return 'the run was cancelled while the ui server booted';
  }

  return `\`${result.command}\` exited ${result.exitCode}`;
};

const joinUrl = (baseUrl: string, path: string): string => {
  return `${trimEndChars(baseUrl, '/')}${path}`;
};

/**
 * @description The lazily booted UI server (docs/workflows/ot-loop-job.md § 14) as a state machine:
 * `idle` to `booting` to `ready` or `unavailable(reason)`. The first task with a `ui:` line boots
 * it (isolating the database first when the branch adds a migration, then the repo's `serve.start`
 * commands, a ready probe and the sign-in); every later task reuses the outcome, and a failed boot
 * is never retried within a run. Nothing here throws or fails the run: a failure becomes
 * `unavailable`, narrated through the `say` port. `teardown` runs `serve.stop` once, if boot ever
 * began, and is safe to call from every settle path.
 * @public
 */
export const createUiServerController = (
  options: UiServerControllerOptions,
): UiServerController => {
  const { config, ports, readyTimeoutMs, signal, worktreeRoot } = options;
  let boot: Promise<BootOutcome> | undefined;
  let stopped: Promise<void> | undefined;
  let started = false;

  const resolveBaseUrl = async (): Promise<
    | { readonly baseUrl: string; readonly kind: 'ok' }
    | { readonly kind: 'unresolved'; readonly reason: string }
  > => {
    if (!config.baseUrl.includes(UI_PORT_PLACEHOLDER)) {
      return { baseUrl: config.baseUrl, kind: 'ok' };
    }

    if (config.uiPort === undefined) {
      return {
        kind: 'unresolved',
        reason: `could not resolve the worktree's ui port: the uiVerification.uiPort key is not configured`,
      };
    }

    const port = await ports.resolveUiPort();

    if (port === undefined) {
      return {
        kind: 'unresolved',
        reason: `could not resolve the worktree's ui port`,
      };
    }

    return {
      baseUrl: config.baseUrl.replaceAll(UI_PORT_PLACEHOLDER, String(port)),
      kind: 'ok',
    };
  };

  /** @description Recursion, not a loop around awaits: each probe depends on the one before. */
  const waitUntilReady = async (
    url: string,
    deadline: number,
  ): Promise<string | undefined> => {
    if (signal.aborted) {
      return 'the run was cancelled while the ui server booted';
    }

    const status = await ports.probe(url);

    if (status !== undefined && status < 500) {
      return undefined;
    }

    if (ports.clock.now() >= deadline) {
      return `${url} did not answer within ${Math.round(readyTimeoutMs / 1000)}s`;
    }

    await ports.clock.sleep(UI_READY_POLL_INTERVAL_MS);

    return waitUntilReady(url, deadline);
  };

  const bootServer = async (): Promise<BootOutcome> => {
    const { isolate } = config.serve;
    const { migrationsGlob } = config;

    if (
      isolate !== undefined &&
      migrationsGlob !== undefined &&
      (await ports.branchAddsMigration(migrationsGlob))
    ) {
      ports.say(
        `this branch adds a migration: isolating the database before the ui server boots`,
      );

      const isolated = await ports.runStart([isolate]);

      if (isolated.kind !== 'green') {
        return unavailable(
          `could not isolate the database: ${describeFailure(isolated)}`,
        );
      }
    }

    const resolved = await resolveBaseUrl();

    if (resolved.kind === 'unresolved') {
      return unavailable(resolved.reason);
    }

    const { baseUrl } = resolved;

    const startResult = await ports.runStart(config.serve.start);

    if (startResult.kind !== 'green') {
      return unavailable(
        `the ui server did not start: ${describeFailure(startResult)}`,
      );
    }

    const notReady = await waitUntilReady(
      joinUrl(baseUrl, config.readyPath),
      ports.clock.now() + readyTimeoutMs,
    );

    if (notReady !== undefined) {
      return unavailable(notReady);
    }

    if (config.auth.kind === 'none') {
      return { baseUrl, kind: 'ready', storageStatePath: undefined };
    }

    const storageStatePath = join(worktreeRoot, UI_STORAGE_STATE_RELATIVE_PATH);
    const signedIn = await ports.signIn({
      authPath: config.auth.path,
      baseUrl,
      storageStatePath,
    });

    if (signedIn.kind === 'no_credentials') {
      return unavailable(UI_NO_CREDENTIALS_REASON);
    }

    if (signedIn.kind === 'failed') {
      return unavailable(`sign-in failed: ${signedIn.reason}`);
    }

    return { baseUrl, kind: 'ready', storageStatePath };
  };

  const runBoot = async (): Promise<BootOutcome> => {
    started = true;

    let outcome: BootOutcome;

    try {
      outcome = await bootServer();
    } catch (error) {
      outcome = unavailable(`ui server boot failed: ${toErrorMessage(error)}`);
    }

    ports.say(
      outcome.kind === 'ready'
        ? `ui server ready at ${outcome.baseUrl}`
        : `ui verification unavailable: ${outcome.reason}`,
    );

    return outcome;
  };

  const ensureReady = (): Promise<BootOutcome> => {
    boot ??= runBoot();

    return boot;
  };

  const verificationFor = async (task: {
    readonly id: string;
    readonly requirements: readonly string[];
  }): Promise<UiServerAvailability> => {
    if (getUiRequirements(task.requirements).length === 0) {
      return { kind: 'none' };
    }

    const outcome = await ensureReady();

    if (outcome.kind === 'unavailable') {
      return { kind: 'unavailable', reason: outcome.reason };
    }

    const evidenceRelativeDir = `${UI_EVIDENCE_RELATIVE_DIR}/${task.id}`;
    const evidenceDir = join(worktreeRoot, evidenceRelativeDir);

    try {
      await ports.ensureDir(evidenceDir);
    } catch (error) {
      return {
        kind: 'unavailable',
        reason: `could not create the evidence directory: ${toErrorMessage(error)}`,
      };
    }

    return {
      baseUrl: outcome.baseUrl,
      evidenceDir,
      evidenceRelativeDir,
      kind: 'available',
      storageStatePath: outcome.storageStatePath,
      verifyCommand: config.verifyCommand,
    };
  };

  const runStop = async (): Promise<void> => {
    // A boot in flight must settle first, or its processes would outlive the stop.
    await boot;

    if (config.serve.stop.length === 0) {
      return;
    }

    ports.say(`stopping the ui server`);

    try {
      const result = await ports.runStop(config.serve.stop);

      if (result.kind !== 'green') {
        ports.say(
          `warning: stopping the ui server failed: ${describeFailure(result)}`,
        );
      }
    } catch (error) {
      ports.say(
        `warning: stopping the ui server failed: ${toErrorMessage(error)}`,
      );
    }
  };

  return {
    teardown: () => {
      if (!started) {
        return Promise.resolve();
      }

      stopped ??= runStop();

      return stopped;
    },
    verificationFor,
  };
};
