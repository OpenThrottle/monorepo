import {
  isRecord,
  isStringArray,
  trimEndChars,
} from '@openthrottle/nodejs-utils';

import type {
  UiVerifyColorScheme,
  UiVerifyExpectation,
  UiVerifyViewport,
} from './args.ts';

/**
 * @description The outcome of one expectation on one path.
 * @public
 */
export interface UiVerifyExpectationResult {
  readonly detail: string;
  readonly kind: UiVerifyExpectation['kind'];
  readonly passed: boolean;
  readonly value: string;
}

/**
 * @description A request that failed, or a same-origin response with status >= 500.
 * @public
 */
export interface UiVerifyFailedRequest {
  readonly reason: string;
  readonly url: string;
}

/**
 * @description What was observed on one path.
 * @public
 */
export interface UiVerifyPathReport {
  readonly consoleErrors: readonly string[];
  readonly expectations: readonly UiVerifyExpectationResult[];
  readonly failedRequests: readonly UiVerifyFailedRequest[];
  /** Where the page ended up after redirects; `null` when navigation itself failed. */
  readonly finalUrl: string | null;
  /** `null` when navigation itself failed. */
  readonly httpStatus: number | null;
  readonly pageErrors: readonly string[];
  readonly passed: boolean;
  readonly path: string;
  /** The page landed on a different pathname than the one requested (e.g. a sign-in redirect). */
  readonly redirected: boolean;
  /** Relative to the working directory; `null` when no screenshot could be taken. */
  readonly screenshot: string | null;
  readonly url: string;
}

/**
 * @description The `report.json` contract, version 1.
 * @public
 */
export interface UiVerifyReport {
  readonly baseUrl: string;
  readonly colorScheme: UiVerifyColorScheme | null;
  readonly passed: boolean;
  readonly paths: readonly UiVerifyPathReport[];
  readonly startedAt: string;
  readonly version: 1;
  readonly viewport: UiVerifyViewport;
}

/**
 * @description The observations for one path before pass/fail is decided.
 * @public
 */
export type UiVerifyPathObservation = Omit<
  UiVerifyPathReport,
  'passed' | 'redirected'
>;

/**
 * @description Whether the page ended on a different pathname than the requested URL. A
 * redirect to a sign-in page must not read as the requested page passing.
 * @public
 */
export const isRedirectedAway = (
  requestedUrl: string,
  finalUrl: string | null,
): boolean => {
  if (finalUrl === null) {
    return false;
  }

  const requested = new URL(requestedUrl);
  const final = new URL(finalUrl);
  const trim = (pathname: string): string => {
    return pathname.length > 1 ? trimEndChars(pathname, '/') : pathname;
  };

  return (
    requested.origin !== final.origin ||
    trim(requested.pathname) !== trim(final.pathname)
  );
};

/**
 * @description Whether a path passed: it loaded, stayed on the requested pathname (unless
 * redirects are allowed), threw no uncaught error and met every expectation. Console errors
 * and failed requests are reported but never fail it.
 * @public
 */
export const computePathPassed = (
  observation: UiVerifyPathObservation,
  allowRedirect: boolean,
): boolean => {
  const redirected = isRedirectedAway(observation.url, observation.finalUrl);

  return (
    observation.httpStatus !== null &&
    (allowRedirect || !redirected) &&
    observation.pageErrors.length === 0 &&
    observation.expectations.every((expectation) => expectation.passed)
  );
};

/**
 * @description Assemble the report from per-path observations.
 * @public
 */
export const buildUiVerifyReport = (input: {
  readonly allowRedirect: boolean;
  readonly baseUrl: string;
  readonly colorScheme: UiVerifyColorScheme | undefined;
  readonly observations: readonly UiVerifyPathObservation[];
  readonly startedAt: string;
  readonly viewport: UiVerifyViewport;
}): UiVerifyReport => {
  const paths = input.observations.map((observation) => {
    return {
      ...observation,
      passed: computePathPassed(observation, input.allowRedirect),
      redirected: isRedirectedAway(observation.url, observation.finalUrl),
    };
  });

  return {
    baseUrl: input.baseUrl,
    colorScheme: input.colorScheme ?? null,
    passed: paths.every((path) => path.passed),
    paths,
    startedAt: input.startedAt,
    version: 1,
    viewport: input.viewport,
  };
};

/**
 * @description The process exit code for a finished run: 0 passed, 1 failed.
 * Usage (2) and missing-browser (3) codes are decided before a report exists.
 * @public
 */
export const exitCodeForReport = (report: UiVerifyReport): 0 | 1 => {
  return report.passed ? 0 : 1;
};

const isNullableString = (value: unknown): value is string | null => {
  return value === null || typeof value === 'string';
};

const isViewport = (value: unknown): value is UiVerifyViewport => {
  return value === 'desktop' || value === 'mobile';
};

const isColorScheme = (value: unknown): value is UiVerifyColorScheme | null => {
  return value === null || value === 'dark' || value === 'light';
};

const readExpectation = (
  value: unknown,
): UiVerifyExpectationResult | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  const { detail, kind, passed, value: expected } = value;

  if (
    typeof detail !== 'string' ||
    (kind !== 'role' && kind !== 'testid' && kind !== 'text') ||
    typeof passed !== 'boolean' ||
    typeof expected !== 'string'
  ) {
    return undefined;
  }

  return { detail, kind, passed, value: expected };
};

const readFailedRequest = (
  value: unknown,
): UiVerifyFailedRequest | undefined => {
  if (
    !isRecord(value) ||
    typeof value['reason'] !== 'string' ||
    typeof value['url'] !== 'string'
  ) {
    return undefined;
  }

  return { reason: value['reason'], url: value['url'] };
};

const readAll = <T>(
  value: unknown,
  read: (entry: unknown) => T | undefined,
): T[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const items: T[] = [];

  for (const entry of value) {
    const item = read(entry);

    if (item === undefined) {
      return undefined;
    }

    items.push(item);
  }

  return items;
};

const readPath = (value: unknown): UiVerifyPathReport | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  const expectations = readAll(value['expectations'], readExpectation);
  const failedRequests = readAll(value['failedRequests'], readFailedRequest);
  const { consoleErrors, finalUrl, httpStatus, pageErrors, passed, path } =
    value;
  const { redirected, screenshot, url } = value;

  if (
    expectations === undefined ||
    failedRequests === undefined ||
    !isStringArray(consoleErrors) ||
    !isNullableString(finalUrl) ||
    !(httpStatus === null || typeof httpStatus === 'number') ||
    !isStringArray(pageErrors) ||
    typeof passed !== 'boolean' ||
    typeof path !== 'string' ||
    typeof redirected !== 'boolean' ||
    !isNullableString(screenshot) ||
    typeof url !== 'string'
  ) {
    return undefined;
  }

  return {
    consoleErrors,
    expectations,
    failedRequests,
    finalUrl,
    httpStatus,
    pageErrors,
    passed,
    path,
    redirected,
    screenshot,
    url,
  };
};

/**
 * @description Parses the text of a `ui:verify` `report.json` defensively into the CLI's own
 * `UiVerifyReport`: every field is checked, and any malformed field or path entry makes the whole
 * report malformed (`undefined`), so a half-written or foreign file never yields misleading counts.
 * @public
 */
export const parseUiVerifyReport = (
  text: string,
): UiVerifyReport | undefined => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }

  if (!isRecord(parsed)) {
    return undefined;
  }

  const paths = readAll(parsed['paths'], readPath);
  const { baseUrl, colorScheme, passed, startedAt, version, viewport } = parsed;

  if (
    paths === undefined ||
    typeof baseUrl !== 'string' ||
    !isColorScheme(colorScheme) ||
    typeof passed !== 'boolean' ||
    typeof startedAt !== 'string' ||
    version !== 1 ||
    !isViewport(viewport)
  ) {
    return undefined;
  }

  return { baseUrl, colorScheme, passed, paths, startedAt, version, viewport };
};
