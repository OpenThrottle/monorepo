import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { isRecord, isStringArray } from '@openthrottle/nodejs-utils';
import type {
  UiVerifyColorScheme,
  UiVerifyExpectationResult,
  UiVerifyFailedRequest,
  UiVerifyPathReport,
  UiVerifyReport,
  UiVerifyViewport,
} from '@openthrottle/openthrottle-agentic-ui-verify';
import { UI_VERIFY_REPORT_FILE_NAME } from '@openthrottle/openthrottle-agentic-ui-verify';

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
export const parseUiEvidenceReport = (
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

/**
 * @description Reads `<evidenceDir>/report.json`; `undefined` when absent (a worker that checked
 * with the browser MCP writes only screenshots) or malformed.
 * @public
 */
export const readUiEvidenceReport = async (
  evidenceDir: string,
): Promise<UiVerifyReport | undefined> => {
  try {
    const text = await readFile(
      join(evidenceDir, UI_VERIFY_REPORT_FILE_NAME),
      'utf8',
    );

    return parseUiEvidenceReport(text);
  } catch {
    return undefined;
  }
};
