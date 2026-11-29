/**
 * @description The heartbeat a flow with `liveRun` needs for the length of its
 * take. Shared by the CLI recorder (`run.ts`) and take capture, so both hold a
 * run in progress the same way.
 */

import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

import { repositoryRoot } from './format.ts';
import type { DemoFlow } from './types.ts';

const HEARTBEAT_SETTLE_TIMEOUT_MS = 10_000;

/** @description One round trip for the heartbeat to flip the run before frame 1. */
const HEARTBEAT_START_DELAY_MS = 2_000;

/**
 * @description Start the heartbeat for a flow that films a run in progress, or
 * return `null` when the flow does not need one. A flow that needs a run to STAY
 * in progress gets `scripts/demo-live-run.ts` alongside the recording, which
 * stamps a real heartbeat and settles the run back afterwards — a child process
 * rather than a database dependency in the recorder, and rather than a demo-only
 * branch in the server's stale sweep.
 */
export const startLiveRunHeartbeat = async (
  flow: DemoFlow,
  env: Readonly<Record<string, string>> | undefined,
): Promise<ChildProcess | null> => {
  const { liveRun } = flow;

  if (liveRun === undefined) {
    return null;
  }

  const { runId, taskId } = liveRun;
  const taskArgs = taskId === undefined ? [] : ['--task', taskId];

  const heartbeat = spawn(
    'pnpm',
    [
      'exec',
      'tsx',
      join(
        repositoryRoot(),
        'packages',
        'openthrottle-showroom',
        'src',
        'scripts',
        'demo-live-run.ts',
      ),
      '--run',
      runId,
      ...taskArgs,
    ],
    // Its own process group: `pnpm exec tsx` is two wrappers deep, and a
    // signal sent to the wrapper alone never reaches the node process that
    // holds the heartbeat, so the runner waited on it forever.
    // `undefined` inherits this process's env (the CLI recorder, whose shell names the demo DB).
    { cwd: repositoryRoot(), detached: true, env, stdio: 'inherit' },
  );
  const heartbeatPid = heartbeat.pid;

  // A detached group does not die with the runner, so a take that throws must
  // still signal it rather than leave a run heartbeating with nobody filming.
  if (heartbeatPid !== undefined) {
    process.once('exit', () => {
      try {
        process.kill(-heartbeatPid, 'SIGINT');
      } catch {
        // Already gone: the normal path stopped it.
      }
    });
  }

  // The opening beat is the run in progress, and a badge that changes two
  // seconds in is a badge the viewer watches change.
  await new Promise((resolve) => setTimeout(resolve, HEARTBEAT_START_DELAY_MS));

  return heartbeat;
};

/**
 * @description SIGINT the heartbeat's whole process group, then wait (bounded)
 * for it to settle the run back to `COMPLETED` before the runner exits.
 *
 * SIGINT rather than SIGKILL: the heartbeat settles the run back to COMPLETED on
 * the way out, which is what returns the workspace to the seeded rule.
 */
export const stopLiveRunHeartbeat = async (
  heartbeat: ChildProcess | null,
): Promise<void> => {
  const pid = heartbeat?.pid;

  if (heartbeat === null || pid === undefined || heartbeat.exitCode !== null) {
    return;
  }

  const exited = new Promise<void>((resolve) => {
    heartbeat.once('exit', () => {
      resolve();
    });
  });

  process.kill(-pid, 'SIGINT');

  await Promise.race([
    exited,
    new Promise<void>((resolve) => {
      setTimeout(resolve, HEARTBEAT_SETTLE_TIMEOUT_MS);
    }),
  ]);
};
