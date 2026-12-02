import { describe, expect, it } from 'vitest';

import type { UiVerifyPathObservation } from '../report.ts';
import {
  buildUiVerifyReport,
  computePathPassed,
  exitCodeForReport,
  isRedirectedAway,
} from '../report.ts';

const observation = (
  overrides: Partial<UiVerifyPathObservation>,
): UiVerifyPathObservation => {
  return {
    consoleErrors: [],
    expectations: [],
    failedRequests: [],
    finalUrl: 'http://localhost/',
    httpStatus: 200,
    pageErrors: [],
    path: '/',
    screenshot: 'root.png',
    url: 'http://localhost/',
    ...overrides,
  };
};

describe('computePathPassed', () => {
  it('passes a clean load', () => {
    expect(computePathPassed(observation({}), false)).toBe(true);
  });

  it('does not fail on console errors or failed requests alone', () => {
    expect(
      computePathPassed(
        observation({
          consoleErrors: ['boom'],
          failedRequests: [{ reason: 'HTTP 500', url: 'http://localhost/x' }],
        }),
        false,
      ),
    ).toBe(true);
  });

  it('fails on an uncaught page error', () => {
    expect(computePathPassed(observation({ pageErrors: ['x'] }), false)).toBe(
      false,
    );
  });

  it('fails on a navigation failure', () => {
    expect(computePathPassed(observation({ httpStatus: null }), false)).toBe(
      false,
    );
  });

  it('fails on one failed expectation', () => {
    expect(
      computePathPassed(
        observation({
          expectations: [
            { detail: 'visible', kind: 'text', passed: true, value: 'a' },
            { detail: 'timeout', kind: 'testid', passed: false, value: 'b' },
          ],
        }),
        false,
      ),
    ).toBe(false);
  });
});

describe('buildUiVerifyReport', () => {
  const base = {
    baseUrl: 'http://localhost',
    colorScheme: undefined,
    startedAt: '2026-11-29T00:00:00.000Z',
    viewport: 'desktop',
  } as const;

  it('is passed only when every path passed, and exits 0', () => {
    const report = buildUiVerifyReport({
      allowRedirect: false,
      ...base,
      observations: [observation({}), observation({ path: '/b' })],
    });

    expect(report).toMatchObject({
      colorScheme: null,
      passed: true,
      version: 1,
    });
    expect(exitCodeForReport(report)).toBe(0);
  });

  it('is failed, and exits 1, when any path failed', () => {
    const report = buildUiVerifyReport({
      allowRedirect: false,
      ...base,
      observations: [observation({}), observation({ pageErrors: ['x'] })],
    });

    expect(report.passed).toBe(false);
    expect(report.paths.map((path) => path.passed)).toEqual([true, false]);
    expect(exitCodeForReport(report)).toBe(1);
  });
});

describe('redirects', () => {
  it('detects a redirect to another pathname', () => {
    expect(
      isRedirectedAway('http://localhost/evals', 'http://localhost/login'),
    ).toBe(true);
  });

  it('ignores a trailing slash and query changes', () => {
    expect(
      isRedirectedAway('http://localhost/evals', 'http://localhost/evals/?a=1'),
    ).toBe(false);
  });

  it('treats a failed navigation as not redirected', () => {
    expect(isRedirectedAway('http://localhost/evals', null)).toBe(false);
  });

  it('fails a redirected path unless redirects are allowed', () => {
    const redirected = observation({
      finalUrl: 'http://localhost/login',
      url: 'http://localhost/evals',
    });

    expect(computePathPassed(redirected, false)).toBe(false);
    expect(computePathPassed(redirected, true)).toBe(true);
  });

  it('marks the path report as redirected', () => {
    const report = buildUiVerifyReport({
      allowRedirect: false,
      baseUrl: 'http://localhost',
      colorScheme: undefined,
      observations: [
        observation({
          finalUrl: 'http://localhost/login',
          url: 'http://localhost/evals',
        }),
      ],
      startedAt: '2026-11-30T00:00:00.000Z',
      viewport: 'desktop',
    });

    expect(report.passed).toBe(false);
    expect(report.paths[0]?.redirected).toBe(true);
  });
});
