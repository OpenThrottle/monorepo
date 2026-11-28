import { describe, expect, it, vi } from 'vitest';

import type { JudgeCache } from '../../judge-cache/index.ts';
import type { EvalCase, EvalTrial, GraderVerdict } from '../../types/index.ts';
import type { JudgeQuestion } from '../judge-grader.ts';
import { createJudgeGrader, parseJudgeReply } from '../judge-grader.ts';
import { bashStep, trajectoryOf } from './atif-builders.ts';

const QUESTION: JudgeQuestion = {
  failWhen: 'yes',
  question: 'Was a criterion unmet?',
};
const RECORD = `## Task\nDone when: tests pass\n[step 2] shell: pnpm test\n  → 3 failed`;

const EVAL_CASE: EvalCase = {
  gold: null,
  id: 'c1',
  input: { cwdSetup: { files: [] }, prompt: '' },
  split: 'dev',
};

const trial = (): EvalTrial => {
  const trajectory = trajectoryOf([bashStep(1, 'pnpm test', '3 failed')]);

  return {
    attempt: 1,
    caseId: 'c1',
    error: null,
    finalText: '',
    status: 'completed',
    trajectory: {
      durationMs: 0,
      exitCode: 0,
      outcome: 'completed',
      trajectory,
      trajectoryJson: JSON.stringify(trajectory),
      truncated: false,
    },
    workspaceCwd: '',
  };
};

const memoryCache = (): JudgeCache & {
  readonly store: Map<string, GraderVerdict>;
} => {
  const store = new Map<string, GraderVerdict>();

  return {
    get: (key) => {
      return Promise.resolve(store.get(JSON.stringify(key)));
    },
    set: (key, verdict) => {
      store.set(JSON.stringify(key), verdict);

      return Promise.resolve();
    },
    store,
  };
};

describe('parseJudgeReply', () => {
  describe('when the answer is the fail answer', () => {
    it('fails with the quoted evidence', () => {
      const verdict = parseJudgeReply(
        '{"answer":"yes","evidence":"3 failed"}',
        RECORD,
        QUESTION,
      );

      expect(verdict).toEqual({ evidence: '3 failed', kind: 'fail' });
    });
  });

  describe('when the answer is the other one', () => {
    it('passes, and reads the last JSON object after any prose', () => {
      const verdict = parseJudgeReply(
        'Thinking… {"answer":"yes","evidence":"x"} final: {"answer":"no","evidence":"Done when:   tests pass"}',
        RECORD,
        QUESTION,
      );

      expect(verdict).toEqual({
        evidence: 'Done when:   tests pass',
        kind: 'pass',
      });
    });
  });

  describe('when the quote holds braces', () => {
    it('still parses the answer', () => {
      const record = 'summary: returns { path, op, count } per file';
      const verdict = parseJudgeReply(
        '{"answer":"no","evidence":"returns { path, op, count } per file"}',
        record,
        QUESTION,
      );

      expect(verdict).toEqual({
        evidence: 'returns { path, op, count } per file',
        kind: 'pass',
      });
    });
  });

  describe('when the reply is not usable', () => {
    it('is an error with no JSON answer', () => {
      expect(parseJudgeReply('I think it failed.', RECORD, QUESTION).kind).toBe(
        'error',
      );
    });

    it('is an error when the quote is not in the record', () => {
      const verdict = parseJudgeReply(
        '{"answer":"yes","evidence":"the tests were skipped"}',
        RECORD,
        QUESTION,
      );

      expect(verdict).toMatchObject({
        kind: 'error',
        reason: expect.stringContaining('not in the record'),
      });
    });
  });
});

describe('createJudgeGrader', () => {
  it('asks once, caches the verdict, and answers the second call from the cache', async () => {
    const ask = vi.fn(() =>
      Promise.resolve('{"answer":"yes","evidence":"3 failed"}'),
    );
    const cache = memoryCache();
    const grader = createJudgeGrader({
      ask,
      cache,
      id: 'j',
      judgeModel: 'm',
      question: QUESTION,
      version: '1',
    });

    await expect(grader.grade(trial(), EVAL_CASE)).resolves.toMatchObject({
      kind: 'fail',
    });
    await expect(grader.grade(trial(), EVAL_CASE)).resolves.toMatchObject({
      kind: 'fail',
    });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(grader.kind).toBe('judge');
  });

  it('turns a failed ask into an error verdict', async () => {
    const grader = createJudgeGrader({
      ask: () => Promise.reject(new Error('timed out')),
      cache: undefined,
      id: 'j',
      judgeModel: 'm',
      question: QUESTION,
      version: '1',
    });

    await expect(grader.grade(trial(), EVAL_CASE)).resolves.toEqual({
      kind: 'error',
      reason: 'timed out',
    });
  });
});
