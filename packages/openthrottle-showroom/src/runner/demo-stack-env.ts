/**
 * @description The environment each process of the demo stack runs with. Pure, so the list of
 * things the stack needs (PIPELINE.md "Four things the demo server needs", plus what the developer
 * app needs to boot at all) is tested rather than remembered.
 */

import { DEMO_USER } from '../fixtures/demo-content.ts';

/** @description The default developer-app port; away from the dev stack's 6020 and the worktree block. */
export const DEMO_DEVELOPER_PORT = 7180;

/** @description The default server port. */
export const DEMO_SERVER_PORT = 7181;

/** @description Flags a demo build must not see: beta surfaces are out of frame for every take. */
const DROPPED_KEYS: readonly string[] = [
  'FEATURE_BETA_PREVIEW',
  'FEATURE_DELTA_PREVIEW',
];

/** @description What the env builders take. */
export interface DemoStackEnvOptions {
  /** @description The calling process's environment, as the starting point. */
  readonly baseEnv: Readonly<Record<string, string | undefined>>;
  /** @description The demo database URL, which wins over `POSTGRES_URL` and the pieces. */
  readonly demoDatabaseUrl: string;
  readonly developerPort: number;
  /** @description Throwaway; production refuses the committed default. */
  readonly jwtSecret: string;
  readonly serverPort: number;
}

const startFrom = (
  baseEnv: Readonly<Record<string, string | undefined>>,
): Record<string, string> => {
  const env: Record<string, string> = {};

  for (const [key, value] of Object.entries(baseEnv)) {
    if (value !== undefined && !DROPPED_KEYS.includes(key)) {
      env[key] = value;
    }
  }

  return env;
};

/**
 * @description The server's environment: the demo database, a production `NODE_ENV`, a throwaway
 * `JWT_SECRET`, the demo author, and the `api` role so no BullMQ processor runs against the demo
 * workspace. The server reads its own `.env` for the rest (dotenv never overrides these).
 */
export const buildDemoServerEnv = (
  options: DemoStackEnvOptions,
): Record<string, string> => {
  const serverUrl = `http://localhost:${String(options.serverPort)}`;
  const database = new URL(options.demoDatabaseUrl);

  return {
    ...startFrom(options.baseEnv),
    API_URL_EXTERNAL: serverUrl,
    API_URL_INTERNAL: serverUrl,
    APP_URL: serverUrl,
    GITHUB_USER: DEMO_USER.githubUsername,
    JWT_SECRET: options.jwtSecret,
    NODE_ENV: 'production',
    OPENTHROTTLE_POSTGRES_URL: options.demoDatabaseUrl,
    // The server's other databases (cms) and Redis come from the pieces, and the root `.env` may
    // point those at the docker bridge (`host.docker.internal`), which a native process cannot
    // resolve. Use the host the demo URL itself resolved to; Redis keeps an explicit override.
    POSTGRES_HOST: database.hostname,
    ...(database.port === '' ? {} : { POSTGRES_PORT: database.port }),
    PORT: String(options.serverPort),
    PROCESS_ROLE: 'api',
    REDIS_HOST: options.baseEnv['REDIS_HOST'] ?? 'localhost',
  };
};

/**
 * @description The environment of a `liveRun` flow's heartbeat (`scripts/demo-live-run.ts`): the
 * caller's own, pointed at the demo database. The heartbeat refuses any database whose name lacks
 * `demo`, so without this it dies on a shell that has no Postgres env, or one aimed at the dev DB.
 */
export const buildDemoLiveRunEnv = (
  options: Pick<DemoStackEnvOptions, 'baseEnv' | 'demoDatabaseUrl'>,
): Record<string, string> => {
  return {
    ...startFrom(options.baseEnv),
    OPENTHROTTLE_POSTGRES_URL: options.demoDatabaseUrl,
  };
};

/**
 * @description The developer app's environment. The app is launched with
 * `--env-file=.env.default`, which never overrides these; `APP_ENV` must be `production` here
 * because that file says `development`, and the app refuses to boot without `APP_NAME` and the
 * `APP_URL*` family.
 */
export const buildDemoDeveloperEnv = (
  options: DemoStackEnvOptions,
): Record<string, string> => {
  const developerUrl = `http://localhost:${String(options.developerPort)}`;
  const serverUrl = `http://localhost:${String(options.serverPort)}`;

  return {
    ...startFrom(options.baseEnv),
    API_URL_EXTERNAL: serverUrl,
    API_URL_INTERNAL: serverUrl,
    APP_ENV: 'production',
    APP_NAME: 'openthrottle-developer',
    APP_NAME_SHORT: 'Dev',
    APP_URL: developerUrl,
    APP_URL_DEVELOPER: developerUrl,
    APP_URL_SERVER: serverUrl,
    JWT_SECRET: options.jwtSecret,
    NODE_ENV: 'production',
    PORT: String(options.developerPort),
  };
};
