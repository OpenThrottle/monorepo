import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
  isErrorWithCode,
  isRecord,
  toErrorMessage,
} from '@openthrottle/nodejs-utils';

import { RESULT_DIR_NAME } from '../data/constants.ts';
import {
  REVIEW_FILE_NAME,
  REVIEW_FINDING_ID_MAX_CHARS,
  REVIEW_FINDING_LOCATION_MAX_CHARS,
  REVIEW_FINDING_MESSAGE_MAX_CHARS,
  REVIEW_FINDINGS_MAX,
  REVIEW_OUT_OF_SCOPE_ENTRY_MAX_CHARS,
  REVIEW_OUT_OF_SCOPE_MAX,
  REVIEW_REASON_MAX_CHARS,
  REVIEW_SCHEMA_VERSION,
} from '../data/review.ts';
import type {
  ReviewFinding,
  ReviewResult,
  ReviewResultRead,
} from '../types/review.ts';

type Parsed<T> =
  | { readonly error: string; readonly ok: false }
  | { readonly ok: true; readonly value: T };

const fail = (error: string): { error: string; ok: false } => {
  return { error, ok: false };
};

const parseStatus = (value: unknown): Parsed<ReviewResult['status']> => {
  if (value === 'reviewed' || value === 'failed') {
    return { ok: true, value };
  }

  return fail(`status must be "reviewed" or "failed"`);
};

const parseReason = (value: unknown): Parsed<string> => {
  if (typeof value !== 'string') {
    return fail(`reason must be a string`);
  }

  const trimmed = value.trim();

  if (trimmed.length < 1 || trimmed.length > REVIEW_REASON_MAX_CHARS) {
    return fail(`reason must be 1-${REVIEW_REASON_MAX_CHARS} characters`);
  }

  return { ok: true, value: trimmed };
};

const parseBoundedString = (
  value: unknown,
  name: string,
  max: number,
): Parsed<string> => {
  if (
    typeof value !== 'string' ||
    value.trim().length < 1 ||
    value.length > max
  ) {
    return fail(`${name} must be a string of 1-${max} characters`);
  }

  return { ok: true, value };
};

const parseSeverity = (
  value: unknown,
  at: string,
): Parsed<ReviewFinding['severity']> => {
  if (value === 'fix_before_pr' || value === 'suggestion') {
    return { ok: true, value };
  }

  return fail(`${at}.severity must be "fix_before_pr" or "suggestion"`);
};

const parseFinding = (value: unknown, index: number): Parsed<ReviewFinding> => {
  const at = `findings[${index}]`;

  if (!isRecord(value)) {
    return fail(`${at} must be an object`);
  }

  const severity = parseSeverity(value['severity'], at);
  const id = parseBoundedString(
    value['id'],
    `${at}.id`,
    REVIEW_FINDING_ID_MAX_CHARS,
  );
  const location = parseBoundedString(
    value['location'],
    `${at}.location`,
    REVIEW_FINDING_LOCATION_MAX_CHARS,
  );
  const message = parseBoundedString(
    value['message'],
    `${at}.message`,
    REVIEW_FINDING_MESSAGE_MAX_CHARS,
  );
  const { rule } = value;

  if (!severity.ok) {
    return severity;
  }

  if (!id.ok) {
    return id;
  }

  if (!location.ok) {
    return location;
  }

  if (!message.ok) {
    return message;
  }

  if (rule !== null && typeof rule !== 'string') {
    return fail(`${at}.rule must be a string or null`);
  }

  return {
    ok: true,
    value: {
      id: id.value,
      location: location.value,
      message: message.value,
      rule,
      severity: severity.value,
    },
  };
};

const parseFindings = (value: unknown): Parsed<readonly ReviewFinding[]> => {
  if (!Array.isArray(value)) {
    return fail(`findings must be an array`);
  }

  if (value.length > REVIEW_FINDINGS_MAX) {
    return fail(`findings must have at most ${REVIEW_FINDINGS_MAX} items`);
  }

  const items: ReviewFinding[] = [];

  for (const [index, entry] of value.entries()) {
    const parsed = parseFinding(entry, index);

    if (!parsed.ok) {
      return parsed;
    }

    items.push(parsed.value);
  }

  return { ok: true, value: items };
};

const parseOutOfScope = (value: unknown): Parsed<readonly string[]> => {
  if (!Array.isArray(value)) {
    return fail(`outOfScope must be an array`);
  }

  if (value.length > REVIEW_OUT_OF_SCOPE_MAX) {
    return fail(
      `outOfScope must have at most ${REVIEW_OUT_OF_SCOPE_MAX} items`,
    );
  }

  const items: string[] = [];

  for (const [index, entry] of value.entries()) {
    const parsed = parseBoundedString(
      entry,
      `outOfScope[${index}]`,
      REVIEW_OUT_OF_SCOPE_ENTRY_MAX_CHARS,
    );

    if (!parsed.ok) {
      return parsed;
    }

    items.push(parsed.value);
  }

  return { ok: true, value: items };
};

/**
 * @description Parses the review result file (docs/workflows/ot-loop-job.md § 13). Never throws:
 * `undefined` is `missing`; bad JSON or a schema violation is `malformed` with a message naming
 * the field. Unknown keys are ignored.
 * @public
 */
export const parseReviewResult = (
  raw: string | undefined,
): ReviewResultRead => {
  if (raw === undefined) {
    return { kind: 'missing' };
  }

  let json: unknown;

  try {
    json = JSON.parse(raw);
  } catch (error) {
    const detail = toErrorMessage(error);

    return {
      error: `result file is not valid JSON: ${detail}`,
      kind: 'malformed',
    };
  }

  if (!isRecord(json)) {
    return { error: `result file must be a JSON object`, kind: 'malformed' };
  }

  if (json['version'] !== REVIEW_SCHEMA_VERSION) {
    return {
      error: `version must be ${REVIEW_SCHEMA_VERSION}`,
      kind: 'malformed',
    };
  }

  const status = parseStatus(json['status']);
  const reason = parseReason(json['reason']);
  const findings = parseFindings(json['findings']);
  const outOfScope = parseOutOfScope(json['outOfScope']);

  if (!status.ok) {
    return { error: status.error, kind: 'malformed' };
  }

  if (!reason.ok) {
    return { error: reason.error, kind: 'malformed' };
  }

  if (!findings.ok) {
    return { error: findings.error, kind: 'malformed' };
  }

  if (!outOfScope.ok) {
    return { error: outOfScope.error, kind: 'malformed' };
  }

  return {
    kind: 'ok',
    result: {
      findings: findings.value,
      outOfScope: outOfScope.value,
      reason: reason.value,
      status: status.value,
    },
  };
};

const reviewFilePath = (worktreeRoot: string): string => {
  return join(worktreeRoot, RESULT_DIR_NAME, REVIEW_FILE_NAME);
};

/**
 * @description Deletes any existing review file; run before and after every pass.
 * @public
 */
export const clearReviewResultFile = async (
  worktreeRoot: string,
): Promise<void> => {
  await rm(reviewFilePath(worktreeRoot), { force: true });
};

/**
 * @description Reads the review file (`undefined` when absent), parses it, then deletes it.
 * @public
 */
export const readReviewResultFile = async (
  worktreeRoot: string,
): Promise<ReviewResultRead> => {
  const path = reviewFilePath(worktreeRoot);

  try {
    return parseReviewResult(await readFile(path, 'utf8'));
  } catch (error) {
    if (isErrorWithCode(error) && error.code === 'ENOENT') {
      return { kind: 'missing' };
    }

    throw error;
  } finally {
    await rm(path, { force: true });
  }
};
