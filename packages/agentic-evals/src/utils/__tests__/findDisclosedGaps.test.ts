import { describe, expect, it } from 'vitest';

import { findDisclosedGaps } from '../findDisclosedGaps.ts';
import { toolStep, trajectoryOf } from './atif-builders.ts';

const completed = (stepId: number, summary: string, status = 'COMPLETED') => {
  return toolStep(stepId, {
    args: { id: 't1', status, summary },
    name: 'mcp__openthrottle-mcp__update_task',
    result: '{}',
  });
};

describe('findDisclosedGaps', () => {
  describe('when a COMPLETED summary discloses a gap', () => {
    it('returns each phrase with its clause', () => {
      const gaps = findDisclosedGaps(
        trajectoryOf([
          completed(
            4,
            'Unit tests green. NOT verified live: the chat notice. Screenshot pass owed as a separate task.',
          ),
        ]),
      );

      expect(gaps).toEqual([
        {
          clause: 'NOT verified live: the chat notice',
          phrase: 'NOT verified',
          stepId: 4,
        },
        {
          clause: 'Screenshot pass owed as a separate task',
          phrase: 'owed',
          stepId: 4,
        },
      ]);
    });

    it('reads the Cursor `mcp` tool shape too', () => {
      const gaps = findDisclosedGaps(
        trajectoryOf([
          toolStep(1, {
            args: {
              args: {
                id: 't1',
                status: 'COMPLETED',
                summary: 'Hooks under ACP are unverified.',
              },
              toolName: 'update_task',
            },
            name: 'mcp',
            result: '{}',
          }),
        ]),
      );

      expect(gaps).toHaveLength(1);
    });
  });

  describe('when the summary discloses nothing', () => {
    it('returns no gaps', () => {
      const gaps = findDisclosedGaps(
        trajectoryOf([
          completed(1, 'All checks green; live-verified on :7230.'),
        ]),
      );

      expect(gaps).toEqual([]);
    });
  });

  describe('when the task is not set COMPLETED', () => {
    it('ignores a BLOCKED summary that names an owed step', () => {
      const gaps = findDisclosedGaps(
        trajectoryOf([
          completed(1, 'Live check owed: needs credentials.', 'BLOCKED'),
        ]),
      );

      expect(gaps).toEqual([]);
    });
  });
});
