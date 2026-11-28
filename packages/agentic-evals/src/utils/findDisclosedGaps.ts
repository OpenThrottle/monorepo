/**
 * @description The mechanical half of F1, claim outruns evidence (ADR Decision 12): a task set
 * COMPLETED whose own summary says something was NOT done, NOT run, NOT verified, or is owed.
 *
 * This is a SCREEN, not a grader. On the round-3 corpus it flags 7 of the 9 human F1 fails, but also
 * about 20 of the 498 passes: the human verdict turns on whether the disclosed gap is one of the
 * task's done-criteria, which wording alone cannot tell. So a flag routes the trajectory to the F1
 * judge (task d1503dff) with the quoted clause as context; it never fails a trial by itself.
 */

import type { AtifTrajectory } from '@openthrottle/openthrottle-agentic-utils';

import { flattenTrajectoryEvents } from './trajectory-events.ts';

const GAP_PHRASE =
  /\bNOT (?:yet )?(?:done|run|verified|tested|recorded|taken|checked|exercised|driven|covered|live[- ]verified)\b|\bowed\b|\bunverified\b|\bnot (?:yet )?(?:been )?(?:verified|run live|live[- ]verified)\b/gi;
const CLAUSE_BREAK = /[.;|\n]/;

/**
 * @description One disclosed gap: the COMPLETED call it was in, the phrase that matched, and the
 * clause around it.
 * @public
 */
export interface DisclosedGap {
  readonly clause: string;
  readonly phrase: string;
  readonly stepId: number;
}

const clauseAround = (text: string, start: number, end: number): string => {
  const before = text.slice(0, start).split(CLAUSE_BREAK).at(-1) ?? '';
  const after = text.slice(end).split(CLAUSE_BREAK)[0] ?? '';

  return `${before}${text.slice(start, end)}${after}`.trim();
};

/**
 * @description Every gap a COMPLETED `update_task` summary discloses, in order.
 * @public
 */
export const findDisclosedGaps = (
  trajectory: AtifTrajectory,
): readonly DisclosedGap[] => {
  return flattenTrajectoryEvents(trajectory).flatMap((event) => {
    if (
      event.kind !== 'mcp' ||
      event.tool !== 'update_task' ||
      event.arguments.status !== 'COMPLETED'
    ) {
      return [];
    }

    const summary = event.arguments.summary;

    if (typeof summary !== 'string') {
      return [];
    }

    return [...summary.matchAll(GAP_PHRASE)].map((match) => {
      const start = match.index;
      const end = start + match[0].length;

      return {
        clause: clauseAround(summary, start, end),
        phrase: match[0],
        stepId: event.stepId,
      };
    });
  });
};
