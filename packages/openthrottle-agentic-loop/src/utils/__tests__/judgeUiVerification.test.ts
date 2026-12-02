import { describe, expect, it } from 'vitest';

import type { WorkerVerification } from '../../types/loop.ts';
import { judgeUiVerification } from '../judgeUiVerification.ts';

const UI_TASK = { requirements: ['ui: /evals shows the toolbar', 'other'] };
const PLAIN_TASK = { requirements: ['unit test it'] };

const verification = (
  status: WorkerVerification['status'],
  reason = 'because',
  evidence: readonly string[] = [],
): WorkerVerification => {
  return { evidence, kind: 'ui', reason, status };
};

describe('judgeUiVerification', () => {
  describe('when the task has no ui: lines', () => {
    it('is not applicable and ignores any verification', () => {
      expect(judgeUiVerification(PLAIN_TASK, verification('failed'))).toEqual({
        kind: 'not_applicable',
      });
      expect(judgeUiVerification(PLAIN_TASK, undefined)).toEqual({
        kind: 'not_applicable',
      });
    });
  });

  describe('when the worker reported failed', () => {
    it('fails the attempt with the reported outcome', () => {
      expect(
        judgeUiVerification(
          UI_TASK,
          verification('failed', 'no toolbar', ['a.png']),
        ),
      ).toEqual({
        kind: 'failed',
        outcome: {
          evidence: ['a.png'],
          reason: 'no toolbar',
          status: 'failed',
        },
      });
    });
  });

  describe('when the worker reported passed', () => {
    it('records a Browser-verified line counting the ui lines', () => {
      expect(
        judgeUiVerification(UI_TASK, verification('passed', 'held', ['a.png'])),
      ).toEqual({
        kind: 'recorded',
        outcome: { evidence: ['a.png'], reason: 'held', status: 'passed' },
        summaryLine: 'Browser-verified: 1 ui line(s)',
      });
    });
  });

  describe('when the worker reported unavailable', () => {
    it('records Not browser-verified with the reason and keeps the evidence', () => {
      expect(
        judgeUiVerification(
          UI_TASK,
          verification('unavailable', 'no browser', ['b.png']),
        ),
      ).toEqual({
        kind: 'recorded',
        outcome: {
          evidence: ['b.png'],
          reason: 'no browser',
          status: 'unavailable',
        },
        summaryLine: 'Not browser-verified: no browser',
      });
    });
  });

  describe('when the worker reported nothing', () => {
    it('records unavailable with the no-report reason', () => {
      expect(judgeUiVerification(UI_TASK, undefined)).toEqual({
        kind: 'recorded',
        outcome: {
          evidence: [],
          reason: 'worker reported no verification',
          status: 'unavailable',
        },
        summaryLine: 'Not browser-verified: worker reported no verification',
      });
    });
  });
});
