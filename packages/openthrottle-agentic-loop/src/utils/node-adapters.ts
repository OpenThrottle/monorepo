import { access, mkdir, readFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

import { sleep, toErrorMessage } from '@openthrottle/nodejs-utils';

import {
  UI_CREDENTIAL_ENV_KEYS,
  UI_DEFAULT_EMAIL,
  UI_SIGN_IN_TIMEOUT_MS,
} from '../data/ui-verification.ts';
import type {
  UiPortSource,
  UiServerPorts,
  UiSignInResult,
} from '../types/ui-verification.ts';
import type { ResolverFs, ScheduleClock } from '../types/validation.ts';
import { firstLine } from './describeAttemptFailure.ts';

const isNotFound = (error: unknown): boolean => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  );
};

/**
 * @description `ResolverFs` over `node:fs/promises`.
 * @public
 */
export const nodeResolverFs: ResolverFs = {
  exists: async (path) => {
    try {
      await access(path);

      return true;
    } catch {
      return false;
    }
  },
  readFile: async (path) => {
    try {
      return await readFile(path, 'utf8');
    } catch (error) {
      if (isNotFound(error)) {
        return undefined;
      }

      throw error;
    }
  },
};

/**
 * @description `ScheduleClock` over `setTimeout` and `Date.now`; the timer never keeps the process alive.
 * @public
 */
export const systemScheduleClock: ScheduleClock = {
  now: () => {
    return Date.now();
  },
  schedule: (callback, delayMs) => {
    const handle = setTimeout(callback, delayMs);

    handle.unref();

    return () => {
      clearTimeout(handle);
    };
  },
};

const PROBE_TIMEOUT_MS = 5_000;
const HYDRATION_SETTLE_MS = 800;

const PORT_VALUE = /^["']?(\d+)["']?$/;

/** @description The number on the first `KEY=value` line for `key` (optional quotes), if any. */
const findPortLine = (content: string, key: string): number | undefined => {
  for (const line of content.split(/\r?\n/)) {
    const match = line.startsWith(`${key}=`)
      ? PORT_VALUE.exec(line.slice(key.length + 1).trim())
      : null;

    if (match?.[1] !== undefined) {
      return Number(match[1]);
    }
  }

  return undefined;
};

const readPortFromSource = async (input: {
  readonly fs: ResolverFs;
  readonly source: UiPortSource;
  readonly worktreeRoot: string;
}): Promise<number | undefined> => {
  const { fs, source, worktreeRoot } = input;
  const root = resolve(worktreeRoot);
  const path = resolve(root, source.file);
  const fromRoot = relative(root, path);

  if (
    fromRoot === '' ||
    fromRoot === '..' ||
    fromRoot.startsWith(`..${sep}`) ||
    isAbsolute(fromRoot)
  ) {
    return undefined;
  }

  const content = await fs.readFile(path);

  return content === undefined ? undefined : findPortLine(content, source.key);
};

/**
 * @description The worktree's UI port, read from the repo's configured `uiVerification.uiPort`
 * sources in order: the first `KEY=value` line (optional quotes) that holds a number wins. A source
 * whose file resolves outside the worktree is skipped. `undefined` when no source says.
 * @public
 */
export const resolveUiPort = async (input: {
  readonly fs: ResolverFs;
  readonly sources: readonly UiPortSource[];
  readonly worktreeRoot: string;
}): Promise<number | undefined> => {
  const { fs, sources, worktreeRoot } = input;

  for (const source of sources) {
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose
    const port = await readPortFromSource({ fs, source, worktreeRoot });

    if (port !== undefined) {
      return port;
    }
  }

  return undefined;
};

/**
 * @description `UiServerPorts['clock']` over `Date.now` and the shared `sleep`.
 * @public
 */
export const systemUiClock: UiServerPorts['clock'] = {
  now: () => {
    return Date.now();
  },
  sleep,
};

/**
 * @description GET `url` once without following redirects (a redirect to the sign-in page still
 * means the server is up); the status, or `undefined` when nothing answered in time.
 * @public
 */
export const probeUrl: UiServerPorts['probe'] = async (url) => {
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });

    await response.body?.cancel();

    return response.status;
  } catch {
    return undefined;
  }
};

/**
 * @description Whether `url` is still the sign-in route (its path or anything under it); a URL that
 * cannot be parsed counts as still signing in, so a sign-in is never claimed on a guess.
 * @public
 */
export const isOnAuthRoute = (url: string, authPath: string): boolean => {
  try {
    const { pathname } = new URL(url);

    return pathname === authPath || pathname.startsWith(`${authPath}/`);
  } catch {
    return true;
  }
};

/** @description What the form sign-in reads from the job's own env; never forwarded anywhere. */
interface UiCredentials {
  readonly email: string;
  readonly password: string;
}

const readCredentials = (
  env: Readonly<Record<string, string | undefined>>,
): UiCredentials | undefined => {
  const password = env[UI_CREDENTIAL_ENV_KEYS.PASSWORD]?.trim() ?? '';
  const email = env[UI_CREDENTIAL_ENV_KEYS.EMAIL]?.trim() || UI_DEFAULT_EMAIL;

  return password === '' ? undefined : { email, password };
};

/**
 * @description Headless Playwright sign-in through the app's real login form (docs/workflows/ot-loop-job.md § 14):
 * opens `baseUrl + authPath`, fills the email and password fields (by label, falling back to
 * input type), submits, waits to leave the sign-in route, and only then writes the context's
 * `storageState`. Staying on the sign-in route is a failure. Credentials come from `env` (the
 * job's own process env: the read-only UI user's `OPENTHROTTLE_BOOTSTRAP_UI_USER_*` variables
 * `scripts/bootstrap-default-user.ts` seeds from) and are never logged or returned.
 * @public
 */
export const createPlaywrightUiSignIn = (
  env: Readonly<Record<string, string | undefined>>,
  timeoutMs: number = UI_SIGN_IN_TIMEOUT_MS,
): UiServerPorts['signIn'] => {
  return async (input): Promise<UiSignInResult> => {
    const credentials = readCredentials(env);

    if (credentials === undefined) {
      return { kind: 'no_credentials' };
    }

    try {
      const { chromium } = await import('playwright');
      const browser = await chromium.launch({ headless: true });

      try {
        const context = await browser.newContext();
        const page = await context.newPage();
        const timeout = timeoutMs;

        await page.goto(`${input.baseUrl}${input.authPath}`, {
          timeout,
          waitUntil: 'domcontentloaded',
        });
        // A controlled input filled before hydration can be reset by it.
        await page.waitForLoadState('networkidle', { timeout });
        await page.waitForTimeout(HYDRATION_SETTLE_MS);

        const email = page
          .getByLabel(/e-?mail/i)
          .or(page.locator('input[type="email"]'))
          .first();
        const password = page
          .getByLabel(/password/i)
          .or(page.locator('input[type="password"]'))
          .first();

        await email.fill(credentials.email, { timeout });
        await password.fill(credentials.password, { timeout });

        const submit = page
          .getByRole('button', { name: /sign in|log in|login/i })
          .first();

        await submit.click({ timeout });

        try {
          await page.waitForURL(
            (url) => !isOnAuthRoute(url.href, input.authPath),
            { timeout },
          );
        } catch {
          // Still on the sign-in route: judged below, with a clearer reason than a timeout.
        }

        if (isOnAuthRoute(page.url(), input.authPath)) {
          return { kind: 'failed', reason: 'still on the sign-in page' };
        }

        await mkdir(dirname(input.storageStatePath), { recursive: true });
        await context.storageState({ path: input.storageStatePath });

        return { kind: 'ok' };
      } finally {
        await browser.close();
      }
    } catch (error) {
      return {
        kind: 'failed',
        reason: firstLine(toErrorMessage(error)) || 'unknown error',
      };
    }
  };
};
