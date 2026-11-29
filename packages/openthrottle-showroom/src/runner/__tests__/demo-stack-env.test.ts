import { describe, expect, test } from 'vitest';

import { DEMO_USER } from '../../fixtures/demo-content.ts';
import {
  buildDemoDeveloperEnv,
  buildDemoLiveRunEnv,
  buildDemoServerEnv,
} from '../demo-stack-env.ts';

const options = {
  baseEnv: {
    APP_ENV: 'development',
    FEATURE_BETA_PREVIEW: 'true',
    FEATURE_DELTA_PREVIEW: 'true',
    KEEP: 'yes',
    NODE_ENV: 'development',
    OPENTHROTTLE_POSTGRES_URL: 'postgresql://dev/openthrottle',
    UNSET: undefined,
  },
  demoDatabaseUrl: 'postgresql://u:p@localhost:6010/openthrottle_demo',
  developerPort: 7180,
  jwtSecret: 'throwaway',
  serverPort: 7181,
};

describe('buildDemoServerEnv', () => {
  const env = buildDemoServerEnv(options);

  test('points at the demo database and runs as production', () => {
    expect(env['OPENTHROTTLE_POSTGRES_URL']).toBe(options.demoDatabaseUrl);
    expect(env['NODE_ENV']).toBe('production');
    expect(env['JWT_SECRET']).toBe('throwaway');
    expect(env['GITHUB_USER']).toBe(DEMO_USER.githubUsername);
    expect(env['PROCESS_ROLE']).toBe('api');
  });

  test('pins Postgres to the demo URL host and Redis to localhost unless told', () => {
    expect(env['POSTGRES_HOST']).toBe('localhost');
    expect(env['POSTGRES_PORT']).toBe('6010');
    expect(env['REDIS_HOST']).toBe('localhost');
    expect(
      buildDemoServerEnv({
        ...options,
        baseEnv: { REDIS_HOST: 'redis.internal' },
      })['REDIS_HOST'],
    ).toBe('redis.internal');
  });

  test('listens on its own port and drops the preview flags', () => {
    expect(env['PORT']).toBe('7181');
    expect(env['API_URL_INTERNAL']).toBe('http://localhost:7181');
    expect(env).not.toHaveProperty('FEATURE_BETA_PREVIEW');
    expect(env).not.toHaveProperty('FEATURE_DELTA_PREVIEW');
    expect(env['KEEP']).toBe('yes');
    expect(env).not.toHaveProperty('UNSET');
  });
});

describe('buildDemoDeveloperEnv', () => {
  const env = buildDemoDeveloperEnv(options);

  test('is a production app that names itself and its URLs', () => {
    expect(env['APP_ENV']).toBe('production');
    expect(env['NODE_ENV']).toBe('production');
    expect(env['APP_NAME']).toBe('openthrottle-developer');
    expect(env['APP_NAME_SHORT']).toBe('Dev');
    expect(env['APP_URL']).toBe('http://localhost:7180');
    expect(env['APP_URL_SERVER']).toBe('http://localhost:7181');
    expect(env['PORT']).toBe('7180');
  });

  test('talks to the demo server and drops the preview flags', () => {
    expect(env['API_URL_EXTERNAL']).toBe('http://localhost:7181');
    expect(env['API_URL_INTERNAL']).toBe('http://localhost:7181');
    expect(env).not.toHaveProperty('FEATURE_BETA_PREVIEW');
    expect(env).not.toHaveProperty('FEATURE_DELTA_PREVIEW');
  });
});

describe('buildDemoLiveRunEnv', () => {
  const env = buildDemoLiveRunEnv(options);

  test('points the heartbeat at the demo database, over the dev one', () => {
    expect(env['OPENTHROTTLE_POSTGRES_URL']).toBe(options.demoDatabaseUrl);
  });

  test('keeps the caller env and drops the preview flags', () => {
    expect(env['KEEP']).toBe('yes');
    expect(env).not.toHaveProperty('UNSET');
    expect(env).not.toHaveProperty('FEATURE_BETA_PREVIEW');
  });
});
