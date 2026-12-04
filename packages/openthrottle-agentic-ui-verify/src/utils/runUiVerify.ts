import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { toErrorMessage } from '@openthrottle/nodejs-utils';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { chromium } from 'playwright';

import { UI_VERIFY_REPORT_FILE_NAME } from '../data/contract.ts';
import type { UiVerifyExpectation, UiVerifyOptions } from './args.ts';
import { splitRoleExpectation } from './args.ts';
import { ensureOtLoopGitignore } from './ensureOtLoopGitignore.ts';
import { isBrowserMissingError } from './isBrowserMissingError.ts';
import type {
  UiVerifyExpectationResult,
  UiVerifyFailedRequest,
  UiVerifyPathObservation,
  UiVerifyReport,
} from './report.ts';
import { buildUiVerifyReport } from './report.ts';
import { screenshotFileNames } from './screenshot.ts';

/**
 * @description How a run ended. `report` carries the written report whether or not it passed.
 * @public
 */
export type RunUiVerifyResult =
  | { readonly kind: 'browser-missing'; readonly message: string }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'ok'; readonly report: UiVerifyReport }
  | { readonly kind: 'usage-error'; readonly message: string };

/**
 * @description Budget for one expectation to become visible. Short, but long enough that
 * a hydration delay after `networkidle` does not false-fail.
 */
const EXPECTATION_TIMEOUT_MS = 5000;

const VIEWPORTS = {
  desktop: { height: 800, width: 1280 },
  mobile: { height: 812, width: 375 },
};

const locate = (page: Page, expectation: UiVerifyExpectation): Locator => {
  if (expectation.kind === 'testid') {
    return page.getByTestId(expectation.value);
  }

  if (expectation.kind === 'text') {
    return page.getByText(expectation.value);
  }

  const { name, role } = splitRoleExpectation(expectation.value);
  // The role selector engine takes any string role; `getByRole` only a closed union.
  const nameClause =
    name === undefined ? '' : `[name=${JSON.stringify(name)}i]`;

  return page.locator(`role=${role}${nameClause}`);
};

const checkExpectation = async (
  page: Page,
  expectation: UiVerifyExpectation,
): Promise<UiVerifyExpectationResult> => {
  try {
    await locate(page, expectation)
      .first()
      .waitFor({ state: 'visible', timeout: EXPECTATION_TIMEOUT_MS });

    return { ...expectation, detail: `visible`, passed: true };
  } catch (error) {
    const firstLine = toErrorMessage(error).split('\n')[0] ?? 'not found';

    return { ...expectation, detail: firstLine, passed: false };
  }
};

const observePath = async (input: {
  readonly context: BrowserContext;
  readonly cwd: string;
  readonly options: UiVerifyOptions;
  readonly outDir: string;
  readonly path: string;
  readonly screenshotName: string;
}): Promise<UiVerifyPathObservation> => {
  const { context, cwd, options, outDir, path, screenshotName } = input;
  const url = new URL(path, options.baseUrl).toString();
  const origin = new URL(options.baseUrl).origin;
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: UiVerifyFailedRequest[] = [];
  const page = await context.newPage();

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });
  page.on('requestfailed', (request) => {
    failedRequests.push({
      reason: request.failure()?.errorText ?? 'request failed',
      url: request.url(),
    });
  });
  page.on('response', (response) => {
    const isSameOrigin = response.url().startsWith(origin);

    if (isSameOrigin && response.status() >= 500) {
      failedRequests.push({
        reason: `HTTP ${response.status()}`,
        url: response.url(),
      });
    }
  });

  let navigationFailed = false;
  let status = 0;
  const expectations: UiVerifyExpectationResult[] = [];
  let screenshot: string | null = null;
  let finalUrl: string | null = null;

  try {
    const response = await page.goto(url, {
      timeout: options.timeoutMs,
      waitUntil: 'domcontentloaded',
    });

    status = response?.status() ?? 0;

    try {
      await page.waitForLoadState('networkidle', {
        timeout: options.timeoutMs,
      });
    } catch {
      process.stderr.write(`ui:verify: ${path} never reached networkidle\n`);
    }
    // The `load` state is `document.readyState === 'complete'`.
    await page.waitForLoadState('load', { timeout: options.timeoutMs });

    for (const expectation of options.expectations) {
      // Sequential on purpose: one page, and the waits are short.
      // eslint-disable-next-line no-await-in-loop -- one page, ordered checks
      expectations.push(await checkExpectation(page, expectation));
    }

    // Read after the expectations: a client-side redirect can land after hydration.
    finalUrl = page.url();

    const file = join(outDir, screenshotName);

    await page.screenshot({ fullPage: true, path: file });
    screenshot = relative(cwd, file);
  } catch (error) {
    failedRequests.push({
      reason: `navigation: ${toErrorMessage(error).split('\n')[0] ?? 'failed'}`,
      url,
    });
    navigationFailed = true;
  } finally {
    await page.close();
  }

  return {
    consoleErrors,
    expectations,
    failedRequests,
    finalUrl: navigationFailed ? null : finalUrl,
    httpStatus: navigationFailed ? null : status,
    pageErrors,
    path,
    screenshot,
    url,
  };
};

const launch = async (): Promise<
  | { readonly browser: Browser; readonly kind: 'ok' }
  | { readonly kind: 'browser-missing' | 'error'; readonly message: string }
> => {
  try {
    return { browser: await chromium.launch({ headless: true }), kind: 'ok' };
  } catch (error) {
    const message = toErrorMessage(error);

    return {
      kind: isBrowserMissingError(message) ? 'browser-missing' : 'error',
      message,
    };
  }
};

/**
 * @description Run the verification: open each path in headless Chromium, collect console
 * errors, uncaught page errors and failed requests, check the expectations, take a
 * full-page screenshot and write `report.json` into the evidence directory. Screenshot
 * paths in the report are relative to `cwd`.
 * @public
 */
export const runUiVerify = async (
  options: UiVerifyOptions,
  cwd: string,
): Promise<RunUiVerifyResult> => {
  const hasStorageState = options.storageState !== undefined;
  const storageStatePath = hasStorageState
    ? resolve(cwd, options.storageState ?? '')
    : undefined;

  if (storageStatePath !== undefined && !existsSync(storageStatePath)) {
    return {
      kind: 'usage-error',
      message: `--storage-state file not found: ${storageStatePath}`,
    };
  }

  const outDir = resolve(cwd, options.outDir);

  mkdirSync(outDir, { recursive: true });
  ensureOtLoopGitignore(outDir);

  const launched = await launch();

  if (launched.kind !== 'ok') {
    return launched;
  }

  const { browser } = launched;
  const startedAt = new Date().toISOString();

  try {
    const isMobile = options.viewport === 'mobile';
    const context = await browser.newContext({
      colorScheme: options.colorScheme,
      hasTouch: isMobile,
      isMobile,
      storageState: storageStatePath,
      viewport: VIEWPORTS[options.viewport],
    });
    const names = screenshotFileNames(options.paths);
    const observations: UiVerifyPathObservation[] = [];

    for (const [index, path] of options.paths.entries()) {
      // Sequential on purpose: paths share one context and its cookies.
      // eslint-disable-next-line no-await-in-loop -- ordered, shared session
      const observation = await observePath({
        context,
        cwd,
        options,
        outDir,
        path,
        screenshotName: names[index] ?? `path-${index}.png`,
      });

      observations.push(observation);
    }

    const report = buildUiVerifyReport({
      allowRedirect: options.allowRedirect,
      baseUrl: options.baseUrl,
      colorScheme: options.colorScheme,
      observations,
      startedAt,
      viewport: options.viewport,
    });

    writeFileSync(
      join(outDir, UI_VERIFY_REPORT_FILE_NAME),
      `${JSON.stringify(report, null, 2)}\n`,
    );

    return { kind: 'ok', report };
  } catch (error) {
    return { kind: 'error', message: toErrorMessage(error) };
  } finally {
    await browser.close();
  }
};
