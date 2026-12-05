import type {
  UiVerifyPathReport,
  UiVerifyReport,
} from '@openthrottle/openthrottle-agentic-ui-verify';

/**
 * @description A passing `UiVerifyPathReport` for `path`, overridable per field.
 */
export const makeUiVerifyPath = (
  path: string,
  overrides: Partial<UiVerifyPathReport> = {},
): UiVerifyPathReport => {
  return {
    consoleErrors: [],
    expectations: [],
    failedRequests: [],
    finalUrl: `http://localhost:3000${path}`,
    httpStatus: 200,
    pageErrors: [],
    passed: true,
    path,
    redirected: false,
    screenshot: null,
    url: `http://localhost:3000${path}`,
    ...overrides,
  };
};

/**
 * @description A `UiVerifyReport` over the given paths; `passed` is true when every path passed.
 */
export const makeUiVerifyReport = (
  paths: readonly UiVerifyPathReport[],
): UiVerifyReport => {
  return {
    baseUrl: 'http://localhost:3000',
    colorScheme: null,
    passed: paths.every((entry) => entry.passed),
    paths,
    startedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
    viewport: 'desktop',
  };
};
