/**
 * @description Node implementations of the checkout and agent ports: a detached git worktree at the
 * PR head, and one headless driver run with the read-only tool policy.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { toErrorMessage } from '@openthrottle/nodejs-utils';
import type { RunAgentPromptResult } from '@openthrottle/openthrottle-drivers';
import {
  DRIVER_TOOL_ACCESS,
  runAgentPrompt,
} from '@openthrottle/openthrottle-drivers';

import type { CheckAgent, CheckoutPort } from '../types/ports.ts';

const execFileAsync = promisify(execFile);

/** @description Every git call ignores the repository's hooks: the checkout is PR head content. */
const git = async (
  repoDir: string,
  args: readonly string[],
): Promise<string> => {
  const { stdout } = await execFileAsync(
    'git',
    ['-C', repoDir, '-c', 'core.hooksPath=/dev/null', ...args],
    { maxBuffer: 16 * 1024 * 1024 },
  );

  return stdout.trim();
};

const hasCommit = async (repoDir: string, sha: string): Promise<boolean> => {
  try {
    await git(repoDir, ['cat-file', '-e', `${sha}^{commit}`]);

    return true;
  } catch {
    return false;
  }
};

/** @public */
export interface GitCheckoutOptions {
  readonly pullNumber: number;
  /** Remote the PR lives on, usually `origin`. */
  readonly remote: string;
  /** An existing clone of the repository; worktrees are added to it. */
  readonly repoDir: string;
}

/**
 * @description A detached worktree at the head sha, in a fresh temp directory, removed on dispose.
 * Fetches `refs/pull/<n>/head` first (it reaches fork PRs), then the sha itself if the PR has moved
 * on. Nothing is installed or built.
 * @public
 */
export const createGitCheckout = (
  options: GitCheckoutOptions,
): CheckoutPort => {
  const { remote, repoDir } = options;

  return {
    prepare: async (sha) => {
      if (!(await hasCommit(repoDir, sha))) {
        await git(repoDir, [
          'fetch',
          '--no-tags',
          remote,
          `+refs/pull/${options.pullNumber}/head`,
        ]);
      }

      if (!(await hasCommit(repoDir, sha))) {
        await git(repoDir, ['fetch', '--no-tags', remote, sha]);
      }

      const parent = await mkdtemp(join(tmpdir(), 'ot-pr-check-'));
      const path = join(parent, 'head');

      await git(repoDir, ['worktree', 'add', '--detach', path, sha]);

      return {
        dispose: async () => {
          try {
            await git(repoDir, ['worktree', 'remove', '--force', path]);
          } finally {
            await rm(parent, { force: true, recursive: true });
          }
        },
        path,
      };
    },
  };
};

/** @description Why a driver run produced no answer, with the tail of its output. */
const describeFailedRun = (result: RunAgentPromptResult): string => {
  const tail = result.output.slice(-2000);

  if (result.usageLimit !== null) {
    return `${result.status}: usage limit reached\n${tail}`;
  }

  if (result.accountError !== null) {
    return `${result.status}: ${result.accountError.message ?? result.accountError.kind}\n${tail}`;
  }

  return `${result.status}: exit ${String(result.exitCode)}\n${tail}`;
};

/** @public */
export interface DriverCheckAgentOptions {
  /** Model when a check names none; `undefined` lets the CLI choose. */
  readonly defaultModel: string | undefined;
  readonly driverId: string;
}

/**
 * @description Runs a check on an OT driver: read-only tools (anything that would need approval is
 * dropped, never approved), the checkout's own agent config isolated, no OT MCP servers, and only
 * the allowlisted host env. A driver that cannot do both is refused by the drivers package.
 * @public
 */
export const createDriverCheckAgent = (
  options: DriverCheckAgentOptions,
): CheckAgent => {
  return {
    run: async (input) => {
      try {
        const result = await runAgentPrompt({
          cwd: input.cwd,
          driverId: options.driverId,
          model: input.model ?? options.defaultModel,
          prompt: input.prompt,
          repoAgentConfig: {
            kind: 'isolated',
            mcpServerNames: [],
            mcpServers: {},
          },
          signal: input.signal,
          timeoutMs: input.timeoutMs,
          toolAccess: DRIVER_TOOL_ACCESS.readOnly,
        });

        if (result.status === 'ok') {
          return { kind: 'ok', output: result.output };
        }

        if (result.status === 'timeout') {
          return { kind: 'timeout' };
        }

        return { detail: describeFailedRun(result), kind: 'failed' };
      } catch (error) {
        return { detail: toErrorMessage(error), kind: 'failed' };
      }
    },
  };
};
