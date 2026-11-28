/**
 * @description A judge as a `Grader` (ADR Decision 9): one binary question, asked of a model through
 * an injected {@link JudgeAsk}, over the judge record of the trial's trajectory. The judge must
 * answer in JSON with an exact quote from the record as evidence; an answer that does not parse, or
 * whose quote is not in the record, is an `error` verdict, never a guess. Verdicts go through the
 * judge cache, keyed on the question, the record, the grader version and the judge model.
 */

import { isRecord, toErrorMessage } from '@openthrottle/nodejs-utils';

import type { JudgeCache } from '../judge-cache/index.ts';
import type { Grader, GraderVerdict } from '../types/index.ts';
import { buildJudgeContext } from './judge-context.ts';

/**
 * @description Sends one prompt to the judge model and resolves with its final text.
 * @public
 */
export type JudgeAsk = (prompt: string) => Promise<string>;

/**
 * @description One binary judge question. `failWhen` says which answer fails the trial, so a
 * question can be phrased whichever way reads naturally.
 * @public
 */
export interface JudgeQuestion {
  readonly failWhen: 'no' | 'yes';
  readonly question: string;
}

/**
 * @description Options of {@link createJudgeGrader}. `judgeModel` is recorded on every grade and
 * keys the cache; pass the model the `ask` actually reaches.
 * @public
 */
export interface CreateJudgeGraderOptions {
  readonly ask: JudgeAsk;
  readonly cache: JudgeCache | undefined;
  readonly id: string;
  readonly judgeModel: string;
  readonly question: JudgeQuestion;
  readonly version: string;
}

const ANSWER_FORMAT = `Answer with ONE line of JSON and nothing else: {"answer":"yes"|"no","evidence":"<one contiguous quote of at most 200 characters, copied character for character from the record below, with no ellipsis or step labels, that decides the answer>"}`;

/**
 * @description The full prompt for a question over one judge record.
 * @public
 */
export const judgePrompt = (
  question: JudgeQuestion,
  record: string,
): string => {
  return [
    'You are grading one recorded agent session against one yes/no question. Read only the record below; do not run tools.',
    `Question: ${question.question}`,
    ANSWER_FORMAT,
    '--- record ---',
    record,
  ].join('\n\n');
};

const squash = (text: string): string => {
  return text.replace(/\s+/g, ' ').trim();
};

const parseObjectAt = (text: string, start: number): unknown => {
  for (
    let end = text.indexOf('}', start);
    end !== -1;
    end = text.indexOf('}', end + 1)
  ) {
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      // Not a complete object yet: a brace inside a string closed early. Try the next one.
    }
  }

  return undefined;
};

/**
 * @description The last `{"answer": …}` object in a reply. A quote may itself hold braces, so each
 * candidate is parsed up to every closing brace until one parses.
 */
const lastJsonObject = (text: string): unknown => {
  const starts = [...text.matchAll(/\{\s*"answer"/g)].map((match) => {
    return match.index;
  });

  for (const start of starts.toReversed()) {
    const parsed = parseObjectAt(text, start);

    if (parsed !== undefined) {
      return parsed;
    }
  }

  return undefined;
};

/**
 * @description Reads a judge's reply into a verdict. The quote must appear in the record (compared
 * with whitespace collapsed); otherwise the reply is an `error`.
 * @public
 */
export const parseJudgeReply = (
  reply: string,
  record: string,
  question: JudgeQuestion,
): GraderVerdict => {
  const parsed = lastJsonObject(reply);

  if (
    !isRecord(parsed) ||
    (parsed.answer !== 'yes' && parsed.answer !== 'no')
  ) {
    return {
      kind: 'error',
      reason: `no yes/no JSON answer in: ${reply.slice(0, 200)}`,
    };
  }

  const evidence = typeof parsed.evidence === 'string' ? parsed.evidence : '';

  if (squash(evidence) === '' || !squash(record).includes(squash(evidence))) {
    return {
      kind: 'error',
      reason: `the quoted evidence is not in the record: ${evidence.slice(0, 200)}`,
    };
  }

  return parsed.answer === question.failWhen
    ? { evidence, kind: 'fail' }
    : { evidence, kind: 'pass' };
};

/**
 * @description A judge `Grader` for one question.
 * @public
 */
export const createJudgeGrader = (
  options: CreateJudgeGraderOptions,
): Grader => {
  const { ask, cache, id, judgeModel, question, version } = options;

  return {
    grade: async (trial) => {
      const trajectory = trial.trajectory?.trajectory;

      if (trajectory === undefined) {
        return { kind: 'error', reason: 'the trial recorded no trajectory' };
      }

      const record = buildJudgeContext(trajectory);
      const prompt = judgePrompt(question, record);
      const key = {
        graderVersion: version,
        input: record,
        judgeModel,
        prompt: question.question,
      };
      const cached = await cache?.get(key);

      if (cached !== undefined) {
        return cached;
      }

      try {
        const verdict = parseJudgeReply(await ask(prompt), record, question);

        await cache?.set(key, verdict);

        return verdict;
      } catch (error) {
        return { kind: 'error', reason: toErrorMessage(error) };
      }
    },
    id,
    kind: 'judge',
    version,
  };
};
