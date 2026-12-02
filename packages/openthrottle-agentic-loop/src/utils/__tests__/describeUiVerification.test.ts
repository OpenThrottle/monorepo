import { describe, expect, it } from 'vitest';

import type { TaskUiVerification } from '../../types/loop.ts';
import { describeUiVerification } from '../describeUiVerification.ts';
import { makeUiVerifyPath, makeUiVerifyReport } from './ui-report-fixtures.ts';

const REPORT = makeUiVerifyReport([
  makeUiVerifyPath('/a', { consoleErrors: ['x'] }),
  makeUiVerifyPath('/b', { consoleErrors: ['x', 'y'], passed: false }),
  makeUiVerifyPath('/c'),
]);

const outcome = (
  status: TaskUiVerification['status'],
  reason = 'because',
): TaskUiVerification => {
  return { evidence: [], reason, status };
};

describe('describeUiVerification', () => {
  describe('when the check passed', () => {
    it('counts the ui lines', () => {
      expect(
        describeUiVerification({
          attempt: 1,
          outcome: outcome('passed'),
          report: undefined,
          uiLineCount: 2,
        }),
      ).toBe('ui verify: passed — 2 ui line(s)');
    });
  });

  describe('when the check failed', () => {
    it('names the attempt and only the first reason line', () => {
      expect(
        describeUiVerification({
          attempt: 2,
          outcome: outcome('failed', 'toolbar missing\nsecond line'),
          report: undefined,
          uiLineCount: 2,
        }),
      ).toBe('ui verify: failed (attempt 2) — toolbar missing');
    });
  });

  describe('when the check was unavailable', () => {
    it('gives the reason', () => {
      expect(
        describeUiVerification({
          attempt: 1,
          outcome: outcome('unavailable', 'no browser'),
          report: undefined,
          uiLineCount: 1,
        }),
      ).toBe('ui verify: unavailable — no browser');
    });
  });

  describe('when a report was found', () => {
    it('appends the path and console-error counts', () => {
      expect(
        describeUiVerification({
          attempt: 1,
          outcome: outcome('passed'),
          report: REPORT,
          uiLineCount: 3,
        }),
      ).toBe('ui verify: passed — 3 ui line(s), 2/3 paths, 3 console errors');
    });
  });
});
