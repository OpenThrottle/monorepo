/**
 * Unit tests for env resolution (`config/env`).
 *
 * Resolution is by LOCATION, and each location is exercised in isolation as
 * well as against the one below it:
 *
 *   1. `<repoRoot>/.env` — OpenThrottle checkouts only
 *   2. `process.env`
 *   3. `~/.openthrottle/.env`
 *
 * `$HOME` is redirected at a tmpdir for the user-global layer; `os.homedir()`
 * follows it on POSIX and the module resolves the directory per call.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  describeTelemetryConfig,
  isOpenThrottleCheckout,
  loadRepoEnv,
  normalizeLoopbackHost,
  readRepoEnvFile,
  resolveAuthToken,
  resolveGraphqlUrl,
  resolveOtEnv,
  resolveRepoIdentity,
  resolveReportableCwd,
  TELEMETRY_CONFIG_SOURCES,
} from '../../index.ts';

const OT_ENV_KEYS = [
  'OPENTHROTTLE_GRAPHQL_URL',
  'OPENTHROTTLE_MCP_AUTH_TOKEN',
  'OPENTHROTTLE_SERVER_APP_URL',
  'OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN',
  'OPENTHROTTLE_WORKER_GRAPHQL_URL',
] as const;

/** @description Give `root` the marker that identifies an OpenThrottle checkout. */
const makeOpenThrottleCheckout = (root: string): void => {
  const dir = path.join(root, 'applications', 'openthrottle-server');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'openthrottle-server' }),
  );
};

const writeEnv = (dir: string, body: string): void => {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '.env'), body);
};

describe('config/env resolution by location', () => {
  let tmpRoot: string;
  let otRepo: string;
  let foreignRepo: string;
  let fakeHome: string;
  let prevHome: string | undefined;
  const prevEnv = new Map<string, string | undefined>();

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ot-hooks-env-'));
    otRepo = path.join(tmpRoot, 'monorepo');
    foreignRepo = path.join(tmpRoot, 'native-apps');
    fakeHome = path.join(tmpRoot, 'home');
    makeOpenThrottleCheckout(otRepo);
    fs.mkdirSync(foreignRepo, { recursive: true });
    fs.mkdirSync(fakeHome, { recursive: true });

    prevHome = process.env.HOME;
    process.env.HOME = fakeHome;
    for (const key of OT_ENV_KEYS) {
      prevEnv.set(key, process.env[key]);
      delete process.env[key];
    }
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { force: true, recursive: true });
    if (prevHome === undefined) {
      delete process.env.HOME;
    } else {
      process.env.HOME = prevHome;
    }
    for (const [key, value] of prevEnv) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    prevEnv.clear();
  });

  describe('isOpenThrottleCheckout', () => {
    it('matches a checkout carrying the openthrottle-server marker', () => {
      expect(isOpenThrottleCheckout(otRepo)).toBe(true);
    });

    it('fails closed for a foreign repo, a missing path and undefined', () => {
      expect(isOpenThrottleCheckout(foreignRepo)).toBe(false);
      expect(isOpenThrottleCheckout(path.join(tmpRoot, 'nope'))).toBe(false);
      expect(isOpenThrottleCheckout(undefined)).toBe(false);
    });
  });

  describe('the repo layer is gated on the checkout being OpenThrottle', () => {
    it('never opens a foreign repo .env', () => {
      writeEnv(
        foreignRepo,
        'OPENTHROTTLE_GRAPHQL_URL=http://decoy:1/graphql\n',
      );
      expect(readRepoEnvFile(foreignRepo)).toEqual({});
      expect(resolveGraphqlUrl(foreignRepo)).toBeNull();
    });

    it('reads an OpenThrottle checkout .env', () => {
      writeEnv(otRepo, 'OPENTHROTTLE_SERVER_APP_URL="http://localhost:7231"\n');
      expect(resolveGraphqlUrl(otRepo)).toBe('http://127.0.0.1:7231/graphql');
    });
  });

  describe('precedence', () => {
    it('this worktree .env beats a stale ambient shell', () => {
      writeEnv(otRepo, 'OPENTHROTTLE_SERVER_APP_URL="http://localhost:7231"\n');
      process.env.OPENTHROTTLE_SERVER_APP_URL = 'http://localhost:6021';
      expect(resolveGraphqlUrl(otRepo)).toBe('http://127.0.0.1:7231/graphql');
    });

    it('the ambient shell beats the user-global file', () => {
      writeEnv(
        fakeHome + '/.openthrottle',
        'OPENTHROTTLE_GRAPHQL_URL=http://home:3/graphql\n',
      );
      process.env.OPENTHROTTLE_GRAPHQL_URL = 'http://shell:2/graphql';
      expect(resolveGraphqlUrl(otRepo)).toBe('http://shell:2/graphql');
    });

    it('resolves from the user-global file alone, with no repo .env and an empty shell', () => {
      writeEnv(
        path.join(fakeHome, '.openthrottle'),
        'OPENTHROTTLE_GRAPHQL_URL=http://home:3/graphql\nOPENTHROTTLE_MCP_AUTH_TOKEN=home-token\n',
      );
      expect(resolveGraphqlUrl(foreignRepo)).toBe('http://home:3/graphql');
      expect(resolveAuthToken(foreignRepo)).toBe('home-token');
    });

    it('asks each layer for a complete answer before falling through', () => {
      // The repo sets only APP_URL; the user-global file sets GRAPHQL_URL.
      // The repo layer answers first and is not married to the lower layer.
      writeEnv(otRepo, 'OPENTHROTTLE_SERVER_APP_URL="http://localhost:7231"\n');
      writeEnv(
        path.join(fakeHome, '.openthrottle'),
        'OPENTHROTTLE_GRAPHQL_URL=http://home:3/graphql\n',
      );
      expect(resolveGraphqlUrl(otRepo)).toBe('http://127.0.0.1:7231/graphql');
    });

    it('trailing slashes are stripped at every layer', () => {
      writeEnv(
        path.join(fakeHome, '.openthrottle'),
        'OPENTHROTTLE_GRAPHQL_URL=http://home:3/graphql/\n',
      );
      expect(resolveGraphqlUrl(foreignRepo)).toBe('http://home:3/graphql');
    });
  });

  describe('loopback normalization', () => {
    /**
     * Node's fetch may prefer `::1` for `localhost` while the dev server binds
     * only `0.0.0.0`. Telemetry is fail-open, so that connect failure is
     * silent — events divert to JSONL while every surface looks healthy.
     */
    it('pins a localhost host to the IPv4 loopback, preserving the rest', () => {
      expect(normalizeLoopbackHost('http://localhost:7451/graphql')).toBe(
        'http://127.0.0.1:7451/graphql',
      );
      expect(normalizeLoopbackHost('http://localhost/graphql')).toBe(
        'http://127.0.0.1/graphql',
      );
      expect(normalizeLoopbackHost('http://localhost')).toBe(
        'http://127.0.0.1',
      );
      expect(normalizeLoopbackHost('https://localhost:7451/a/b?c=1#d')).toBe(
        'https://127.0.0.1:7451/a/b?c=1#d',
      );
      expect(normalizeLoopbackHost('http://user@localhost:7451/graphql')).toBe(
        'http://user@127.0.0.1:7451/graphql',
      );
    });

    it('leaves every other host alone', () => {
      for (const url of [
        'http://127.0.0.1:7451/graphql',
        'http://[::1]:7451/graphql',
        'http://localhost.example.com/graphql',
        'http://mylocalhost:7451/graphql',
        'http://localhost@example.com/graphql',
        'https://api.openthrottle.dev/graphql',
      ]) {
        expect(normalizeLoopbackHost(url)).toBe(url);
      }
    });

    it('passes a value that is not URL-shaped straight through', () => {
      // Resolution is fail-open; a malformed endpoint must never throw here.
      for (const value of ['', 'localhost:7451', 'not a url', '://localhost']) {
        expect(normalizeLoopbackHost(value)).toBe(value);
      }
    });

    it('normalizes both the explicit and the app-url branch identically', () => {
      writeEnv(
        otRepo,
        'OPENTHROTTLE_GRAPHQL_URL=http://localhost:7451/graphql\n',
      );
      expect(resolveGraphqlUrl(otRepo)).toBe('http://127.0.0.1:7451/graphql');

      writeEnv(otRepo, 'OPENTHROTTLE_SERVER_APP_URL=http://localhost:7451\n');
      expect(resolveGraphqlUrl(otRepo)).toBe('http://127.0.0.1:7451/graphql');
    });

    it('resolves the localhost and 127.0.0.1 forms to the same endpoint', () => {
      writeEnv(
        otRepo,
        'OPENTHROTTLE_GRAPHQL_URL=http://localhost:7451/graphql\n',
      );
      const viaHostname = resolveGraphqlUrl(otRepo);

      writeEnv(
        otRepo,
        'OPENTHROTTLE_GRAPHQL_URL=http://127.0.0.1:7451/graphql\n',
      );
      expect(resolveGraphqlUrl(otRepo)).toBe(viaHostname);
    });
  });

  describe('resolveAuthToken', () => {
    it('prefers the MCP token and falls back to the worker token', () => {
      writeEnv(otRepo, 'OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN=worker\n');
      expect(resolveAuthToken(otRepo)).toBe('worker');
      writeEnv(
        otRepo,
        'OPENTHROTTLE_MCP_AUTH_TOKEN=mcp\nOPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN=worker\n',
      );
      expect(resolveAuthToken(otRepo)).toBe('mcp');
    });

    it('asks each layer for either key before falling through', () => {
      writeEnv(otRepo, 'OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN=repo-worker\n');
      writeEnv(
        path.join(fakeHome, '.openthrottle'),
        'OPENTHROTTLE_MCP_AUTH_TOKEN=home-token\n',
      );
      expect(resolveAuthToken(otRepo)).toBe('repo-worker');
    });
  });

  describe('an explicit blank in the ambient shell stays blank', () => {
    const writeUserEnv = (): void => {
      writeEnv(
        path.join(fakeHome, '.openthrottle'),
        'OPENTHROTTLE_GRAPHQL_URL=http://home:3/graphql\nOPENTHROTTLE_MCP_AUTH_TOKEN=home-token\n',
      );
    };

    it('a blank token never reaches the user-global file', () => {
      writeUserEnv();
      process.env.OPENTHROTTLE_MCP_AUTH_TOKEN = '';
      expect(resolveAuthToken(foreignRepo)).toBe('');
      expect(resolveOtEnv(foreignRepo, 'OPENTHROTTLE_MCP_AUTH_TOKEN')).toBe('');
    });

    it('a blank for either token key closes the whole token concern', () => {
      writeUserEnv();
      process.env.OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN = '   ';
      expect(resolveAuthToken(foreignRepo)).toBe('');
    });

    it('a blank endpoint never reaches the user-global file', () => {
      writeUserEnv();
      process.env.OPENTHROTTLE_GRAPHQL_URL = '';
      expect(resolveGraphqlUrl(foreignRepo)).toBeNull();
    });

    it('an absent key still falls back to the user-global file', () => {
      writeUserEnv();
      expect(resolveAuthToken(foreignRepo)).toBe('home-token');
      expect(resolveGraphqlUrl(foreignRepo)).toBe('http://home:3/graphql');
    });

    it('a blank does not hide a value set in the same shell', () => {
      writeUserEnv();
      process.env.OPENTHROTTLE_MCP_AUTH_TOKEN = '';
      process.env.OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN = 'shell-worker';
      expect(resolveAuthToken(foreignRepo)).toBe('shell-worker');
    });

    it('a blank does not hide this OpenThrottle checkout .env, which ranks above the shell', () => {
      writeUserEnv();
      writeEnv(otRepo, 'OPENTHROTTLE_MCP_AUTH_TOKEN=repo-token\n');
      process.env.OPENTHROTTLE_MCP_AUTH_TOKEN = '';
      expect(resolveAuthToken(otRepo)).toBe('repo-token');
    });

    it('a blank line in a file layer is a template line, not an explicit blank', () => {
      writeUserEnv();
      writeEnv(otRepo, 'OPENTHROTTLE_MCP_AUTH_TOKEN=\n');
      expect(resolveAuthToken(otRepo)).toBe('home-token');
    });

    it('an OT Loop worker in a foreign checkout resolves no token', () => {
      // The worker env OT Loop builds: every OT credential key set to ''.
      writeUserEnv();
      for (const key of [
        'OPENTHROTTLE_MCP_AUTH_TOKEN',
        'OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN',
      ]) {
        process.env[key] = '';
      }
      expect(resolveAuthToken(foreignRepo)).toBe('');
      expect(resolveGraphqlUrl(foreignRepo)).toBe('http://home:3/graphql');
    });

    it('loadRepoEnv never turns a blank file line into an explicit blank', () => {
      writeUserEnv();
      writeEnv(otRepo, 'OPENTHROTTLE_MCP_AUTH_TOKEN=\n');
      loadRepoEnv(otRepo);
      expect(process.env.OPENTHROTTLE_MCP_AUTH_TOKEN).toBeUndefined();
      expect(resolveAuthToken(foreignRepo)).toBe('home-token');
    });
  });
});

describe('repo identity (contract §3)', () => {
  let tmpRoot: string;

  /** A git repo at `root`, with `remote` as origin when given. */
  const makeGitRepo = (root: string, remote: string | null): void => {
    fs.mkdirSync(root, { recursive: true });
    execFileSync('git', ['init', '-q'], { cwd: root });
    if (remote !== null) {
      execFileSync('git', ['remote', 'add', 'origin', remote], { cwd: root });
    }
  };

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ot-hooks-identity-'));
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { force: true, recursive: true });
  });

  describe('resolveRepoIdentity', () => {
    it('normalizes the origin remote, dropping credentials', () => {
      const repo = path.join(tmpRoot, 'with-remote');
      makeGitRepo(repo, 'https://user:token@GitHub.com/Org/Repo.git');

      expect(resolveRepoIdentity(repo)).toBe('https://github.com/Org/Repo');
    });

    it('is null, never the path, when there is no remote', () => {
      const repo = path.join(tmpRoot, 'no-remote');
      makeGitRepo(repo, null);

      expect(resolveRepoIdentity(repo)).toBeNull();
    });

    it('is null outside a git repository', () => {
      expect(resolveRepoIdentity(path.join(tmpRoot, 'missing'))).toBeNull();
    });
  });

  describe('resolveReportableCwd', () => {
    it('keeps the cwd in an OpenThrottle checkout', () => {
      const otRepo = path.join(tmpRoot, 'ot');
      makeOpenThrottleCheckout(otRepo);

      expect(resolveReportableCwd(otRepo, '/work/ot')).toBe('/work/ot');
    });

    it('drops the cwd in a foreign repo', () => {
      const foreignRepo = path.join(tmpRoot, 'foreign');
      fs.mkdirSync(foreignRepo, { recursive: true });

      expect(resolveReportableCwd(foreignRepo, '/home/me/foreign')).toBeNull();
    });
  });
});

describe('describeTelemetryConfig', () => {
  let tmpRoot: string;
  let otRepo: string;
  let foreignRepo: string;
  let fakeHome: string;
  let prevHome: string | undefined;
  const prevEnv = new Map<string, string | undefined>();

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ot-hooks-describe-'));
    otRepo = path.join(tmpRoot, 'monorepo');
    foreignRepo = path.join(tmpRoot, 'native-apps');
    fakeHome = path.join(tmpRoot, 'home');
    makeOpenThrottleCheckout(otRepo);
    fs.mkdirSync(foreignRepo, { recursive: true });
    fs.mkdirSync(fakeHome, { recursive: true });

    prevHome = process.env.HOME;
    process.env.HOME = fakeHome;
    for (const key of [...OT_ENV_KEYS, 'OPENTHROTTLE_TELEMETRY_OFFLINE']) {
      prevEnv.set(key, process.env[key]);
      delete process.env[key];
    }
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { force: true, recursive: true });
    if (prevHome === undefined) {
      delete process.env.HOME;
    } else {
      process.env.HOME = prevHome;
    }
    for (const [key, value] of prevEnv) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    prevEnv.clear();
  });

  it('reports no endpoint for a foreign repo with nothing configured', () => {
    const described = describeTelemetryConfig(foreignRepo);
    expect(described.endpointConfigured).toBe(false);
    expect(described.endpointSource).toBe(TELEMETRY_CONFIG_SOURCES.NONE);
    expect(described.openThrottleCheckout).toBe(false);
    expect(described.offline).toBe(false);
  });

  it('names the layer that answered — repo, then shell, then user-global', () => {
    writeEnv(
      path.join(fakeHome, '.openthrottle'),
      'OPENTHROTTLE_GRAPHQL_URL=http://home:3/graphql\n',
    );
    expect(describeTelemetryConfig(foreignRepo).endpointSource).toBe(
      TELEMETRY_CONFIG_SOURCES.USER_ENV,
    );

    process.env.OPENTHROTTLE_GRAPHQL_URL = 'http://shell:2/graphql';
    expect(describeTelemetryConfig(foreignRepo).endpointSource).toBe(
      TELEMETRY_CONFIG_SOURCES.PROCESS_ENV,
    );

    writeEnv(otRepo, 'OPENTHROTTLE_GRAPHQL_URL=http://repo:1/graphql\n');
    expect(describeTelemetryConfig(otRepo).endpointSource).toBe(
      TELEMETRY_CONFIG_SOURCES.REPO_ENV,
    );
  });

  it('never exposes the endpoint URL or the auth token', () => {
    writeEnv(
      otRepo,
      'OPENTHROTTLE_GRAPHQL_URL=http://secret-host:1/graphql\nOPENTHROTTLE_MCP_AUTH_TOKEN=super-secret\n',
    );
    const described = describeTelemetryConfig(otRepo);
    expect(described.authTokenConfigured).toBe(true);
    expect(described.endpointConfigured).toBe(true);
    expect(JSON.stringify(described)).not.toContain('secret-host');
    expect(JSON.stringify(described)).not.toContain('super-secret');
  });

  it('can exclude the ambient shell, for a caller in a different process', () => {
    // A server describing a checkout is not the process the agent runs in, so
    // its own environment must not count as configuration the agent will see.
    process.env.OPENTHROTTLE_GRAPHQL_URL = 'http://shell:2/graphql';
    process.env.OPENTHROTTLE_MCP_AUTH_TOKEN = 'shell-token';

    const withShell = describeTelemetryConfig(foreignRepo);
    expect(withShell.endpointConfigured).toBe(true);
    expect(withShell.endpointSource).toBe(TELEMETRY_CONFIG_SOURCES.PROCESS_ENV);

    const withoutShell = describeTelemetryConfig(foreignRepo, {
      includeProcessEnv: false,
    });
    expect(withoutShell.endpointConfigured).toBe(false);
    expect(withoutShell.authTokenConfigured).toBe(false);
    expect(withoutShell.endpointSource).toBe(TELEMETRY_CONFIG_SOURCES.NONE);
  });

  it('still reads both file layers when the shell is excluded', () => {
    writeEnv(
      path.join(fakeHome, '.openthrottle'),
      'OPENTHROTTLE_GRAPHQL_URL=http://home:3/graphql\n',
    );
    process.env.OPENTHROTTLE_GRAPHQL_URL = 'http://shell:2/graphql';

    const described = describeTelemetryConfig(foreignRepo, {
      includeProcessEnv: false,
    });
    expect(described.endpointConfigured).toBe(true);
    expect(described.endpointSource).toBe(TELEMETRY_CONFIG_SOURCES.USER_ENV);
  });

  it('reports the offline flag and the buffer directory', () => {
    process.env.OPENTHROTTLE_TELEMETRY_OFFLINE = '1';
    const described = describeTelemetryConfig(foreignRepo);
    expect(described.offline).toBe(true);
    expect(described.telemetryDir).toBe(
      path.join(fakeHome, '.openthrottle', 'skill-usage'),
    );
  });
});
