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
    return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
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
