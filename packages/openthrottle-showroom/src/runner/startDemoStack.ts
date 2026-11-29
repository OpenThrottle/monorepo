/**
 * @description Stand up what a take needs: the demo database freshly seeded, the developer app
 * and the server built, and both served as production builds against the demo database.
 *
 * Reseeds ALWAYS, with `--reset`. `isDemoDataDirty` is a per-flow mtime heuristic for flows that
 * declare `mutates: true`; it cannot see a live-run heartbeat, a hand-run server or a person
 * poking the demo workspace, and a picture's spec hash covers the committed snapshot, not the
 * database's current rows. A reseed is seconds and makes every render start from the same rows,
 * which is the only guarantee a "deterministic" asset can lean on.
 */

import type { ChildProcess } from 'node:child_process';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { join } from 'node:path';

import { sleep, toErrorMessage } from '@openthrottle/nodejs-utils';

import {
  buildDemoDeveloperEnv,
  buildDemoLiveRunEnv,
  buildDemoServerEnv,
  DEMO_DEVELOPER_PORT,
  DEMO_SERVER_PORT,
} from './demo-stack-env.ts';

/**
 * @description A running demo stack. `stop` kills exactly the two processes this stack started.
 * @public
 */
export interface DemoStack {
  /** @description The developer app; pass it to `captureTake` as `baseUrl`. */
  readonly baseUrl: string;
  /** @description The env a `liveRun` heartbeat needs: pass it to `captureTake` as `liveRunEnv`. */
  readonly liveRunEnv: Readonly<Record<string, string>>;
  readonly stop: () => Promise<void>;
}

/**
 * @description Why the stack did not come up.
 * @public
 */
export interface DemoStackError {
  readonly kind:
    | 'build-failed'
    | 'health-timeout'
    | 'port-in-use'
    | 'reseed-failed'
    | 'spawn-failed'
    | 'url-unresolved';
  readonly message: string;
}

/**
 * @description What {@link startDemoStack} takes.
 * @public
 */
export interface StartDemoStackOptions {
  /** @description `undefined` means 7180. */
  readonly developerPort: number | undefined;
  readonly repoRoot: string;
  /** @description `undefined` means 7181. */
  readonly serverPort: number | undefined;
}

type StackResult<TValue> =
  | { readonly error: DemoStackError; readonly ok: false }
  | { readonly ok: true; readonly value: TValue };

const BUILD_TIMEOUT_MS = 20 * 60 * 1000;
const SEED_TIMEOUT_MS = 10 * 60 * 1000;
const HEALTH_TIMEOUT_MS = 120 * 1000;
const STOP_GRACE_MS = 5000;
const OUTPUT_TAIL = 2000;

const failure = (
  kind: DemoStackError['kind'],
  message: string,
): { readonly error: DemoStackError; readonly ok: false } => {
  return { error: { kind, message }, ok: false };
};

const tail = (text: string): string => {
  return text.length > OUTPUT_TAIL ? `...${text.slice(-OUTPUT_TAIL)}` : text;
};

const run = (
  command: string,
  args: readonly string[],
  cwd: string,
  timeout: number,
  extraEnv: Readonly<Record<string, string>> = {},
): Promise<{ readonly output: string; readonly ok: boolean }> => {
  return new Promise((resolve) => {
    execFile(
      command,
      [...args],
      {
        cwd,
        env: { ...process.env, ...extraEnv },
        maxBuffer: 64 * 1024 * 1024,
        timeout,
      },
      (error, stdout, stderr) => {
        const output = `${stdout}\n${stderr}`.trim();

        resolve({
          ok: error === null,
          output:
            error === null ? output : `${toErrorMessage(error)}\n${output}`,
        });
      },
    );
  });
};

const isPortFree = (port: number): Promise<boolean> => {
  return new Promise((resolve) => {
    const probe = createServer();

    probe.once('error', () => {
      resolve(false);
    });
    probe.listen(port, () => {
      probe.close(() => {
        resolve(true);
      });
    });
  });
};

const resolveDemoUrl = async (
  repoRoot: string,
): Promise<StackResult<string>> => {
  const script = join(
    repoRoot,
    'packages/openthrottle-showroom/src/scripts/resolve-demo-url.ts',
  );
  const resolved = await run(
    'pnpm',
    ['exec', 'tsx', '--env-file', '.env', script],
    repoRoot,
    60_000,
    // The same pins seed-demo.sh makes: `.env` may name the docker bridge host, which a native
    // process cannot resolve, and an explicit variable beats `--env-file`.
    {
      DEMO_POSTGRES_DB: process.env['DEMO_POSTGRES_DB'] ?? 'openthrottle_demo',
      POSTGRES_HOST: process.env['POSTGRES_HOST'] ?? 'localhost',
    },
  );
  const url = resolved.output.split('\n').at(-1)?.trim() ?? '';

  if (!resolved.ok || !url.startsWith('postgres')) {
    return failure(
      'url-unresolved',
      `could not resolve the demo database URL: ${tail(resolved.output)}`,
    );
  }

  return { ok: true, value: url };
};

const waitForHttp = async (
  url: string,
  isUp: (response: Response) => boolean,
  isAlive: () => boolean,
): Promise<boolean> => {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;

  while (Date.now() < deadline && isAlive()) {
    try {
      // eslint-disable-next-line no-await-in-loop -- polling: each try waits for the one before
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });

      if (isUp(response)) {
        return true;
      }
    } catch {
      // Not listening yet.
    }

    // eslint-disable-next-line no-await-in-loop -- polling
    await sleep(500);
  }

  return false;
};

interface ManagedProcess {
  readonly child: ChildProcess;
  readonly isAlive: () => boolean;
  readonly output: () => string;
  readonly stop: () => Promise<void>;
}

const startProcess = (
  args: readonly string[],
  cwd: string,
  env: Record<string, string>,
): ManagedProcess => {
  const child = spawn(process.execPath, [...args], {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let collected = '';
  let exited = false;

  const collect = (chunk: Buffer): void => {
    collected = tail(collected + chunk.toString('utf8'));
  };

  child.stdout?.on('data', collect);
  child.stderr?.on('data', collect);
  child.once('exit', () => {
    exited = true;
  });
  // A spawn error (ENOENT) fires 'error', and 'exit' may never follow.
  child.once('error', (error) => {
    exited = true;
    collected = tail(`${collected}\n${toErrorMessage(error)}`);
  });

  return {
    child,
    isAlive: () => !exited,
    output: () => collected,
    stop: async () => {
      if (exited) {
        return;
      }

      child.kill('SIGTERM');

      const deadline = Date.now() + STOP_GRACE_MS;

      while (!exited && Date.now() < deadline) {
        // eslint-disable-next-line no-await-in-loop -- polling for the exit
        await sleep(100);
      }

      if (!exited) {
        child.kill('SIGKILL');
      }
    },
  };
};

/**
 * @description Reseed the demo database, build the developer app and the server, serve both as
 * production builds, wait until they answer, and return the app's URL plus a `stop`. Nothing
 * throws; on any failure everything this call started is already stopped.
 *
 * Needs Postgres and Redis up (`pnpm run database:start`). `nx` caches the two builds, so an
 * unchanged tree makes them cheap. Ports default to 7180 and 7181, away from the dev stack, and a
 * busy port is an error rather than a silent reuse of someone else's server.
 * @public
 */
export const startDemoStack = async (
  options: StartDemoStackOptions,
): Promise<StackResult<DemoStack>> => {
  const { repoRoot } = options;
  const developerPort = options.developerPort ?? DEMO_DEVELOPER_PORT;
  const serverPort = options.serverPort ?? DEMO_SERVER_PORT;

  for (const port of [developerPort, serverPort]) {
    // eslint-disable-next-line no-await-in-loop -- two quick probes, in order
    if (!(await isPortFree(port))) {
      return failure('port-in-use', `port ${String(port)} is already in use`);
    }
  }

  const demoUrl = await resolveDemoUrl(repoRoot);

  if (!demoUrl.ok) {
    return demoUrl;
  }

  const seeded = await run(
    'sh',
    [
      join(repoRoot, 'packages/openthrottle-showroom/src/scripts/seed-demo.sh'),
      '--reset',
    ],
    repoRoot,
    SEED_TIMEOUT_MS,
  );

  if (!seeded.ok) {
    return failure(
      'reseed-failed',
      `reseeding the demo database failed (is Postgres up? \`pnpm run database:start\`): ${tail(seeded.output)}`,
    );
  }

  const built = await run(
    'pnpm',
    [
      'nx',
      'run-many',
      '--target=build',
      '--projects=openthrottle-developer,openthrottle-server',
    ],
    repoRoot,
    BUILD_TIMEOUT_MS,
  );

  if (!built.ok) {
    return failure('build-failed', `the build failed: ${tail(built.output)}`);
  }

  const envOptions = {
    baseEnv: process.env,
    demoDatabaseUrl: demoUrl.value,
    developerPort,
    jwtSecret: randomBytes(48).toString('base64'),
    serverPort,
  };
  const server = startProcess(
    ['--enable-source-maps', './build/src/main.js'],
    join(repoRoot, 'applications/openthrottle-server'),
    buildDemoServerEnv(envOptions),
  );
  const developer = startProcess(
    [
      '--env-file=.env.default',
      './node_modules/@react-router/serve/bin.cjs',
      './build/server/index.js',
    ],
    join(repoRoot, 'applications/openthrottle-developer'),
    buildDemoDeveloperEnv(envOptions),
  );
  let stopped = false;
  const stop = async (): Promise<void> => {
    if (stopped) {
      return;
    }

    stopped = true;
    await Promise.all([developer.stop(), server.stop()]);
  };
  const baseUrl = `http://localhost:${String(developerPort)}`;
  const serverUp = await waitForHttp(
    `http://localhost:${String(serverPort)}/health`,
    (response) => response.ok,
    server.isAlive,
  );

  if (!serverUp) {
    const log = tail(server.output());

    await stop();

    return failure(
      'health-timeout',
      `the server did not answer /health on port ${String(serverPort)}: ${log}`,
    );
  }

  // Any HTTP answer means react-router-serve is listening and the build loaded.
  const developerUp = await waitForHttp(
    `${baseUrl}/auth`,
    (response) => response.status < 500,
    developer.isAlive,
  );

  if (!developerUp) {
    const log = tail(developer.output());

    await stop();

    return failure(
      'health-timeout',
      `the developer app did not answer on port ${String(developerPort)}: ${log}`,
    );
  }

  return {
    ok: true,
    value: { baseUrl, liveRunEnv: buildDemoLiveRunEnv(envOptions), stop },
  };
};
