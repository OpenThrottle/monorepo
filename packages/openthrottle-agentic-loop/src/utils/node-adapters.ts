import { access, mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { sleep, toErrorMessage } from '@openthrottle/nodejs-utils';

import {
  UI_CREDENTIAL_ENV_KEYS,
  UI_DEFAULT_EMAIL,
  UI_SIGN_IN_TIMEOUT_MS,
} from '../data/ui-verification.ts';
import type {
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
const DEVELOPER_PORT_LINE = /^OPENTHROTTLE_DEVELOPER_PORT=["']?(\d+)["']?\s*$/m;
const PORT_BASE_LINE = /^OT_PORT_BASE=(\d+)\s*$/m;

/**
 * @description The worktree's UI (developer app) port: `OPENTHROTTLE_DEVELOPER_PORT` in the
 * worktree's root `.env` (what `worktree:serve developer` binds), else the allocated block's base
 * from `.worktree-ports` (the developer app is `base + 0`). `undefined` when neither says.
 * @public
 */
export const resolveUiPort = async (input: {
  readonly fs: ResolverFs;
  readonly worktreeRoot: string;
}): Promise<number | undefined> => {
  const { fs, worktreeRoot } = input;
  const env = await fs.readFile(join(worktreeRoot, '.env'));
  const fromEnv = env?.match(DEVELOPER_PORT_LINE)?.[1];

  if (fromEnv !== undefined) {
    return Number(fromEnv);
  }

  const ports = await fs.readFile(join(worktreeRoot, '.worktree-ports'));
  const fromBase = ports?.match(PORT_BASE_LINE)?.[1];

  return fromBase === undefined ? undefined : Number(fromBase);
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
