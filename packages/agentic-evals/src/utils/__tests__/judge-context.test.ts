import { describe, expect, it } from 'vitest';

import { buildJudgeContext } from '../judge-context.ts';
import { bashStep, toolStep, trajectoryOf, userStep } from './atif-builders.ts';

const taskResult = JSON.stringify({
  task: {
    description: 'Add migration 150. Done when: it applies twice cleanly.',
    requirementsJson: '["Migration applies cleanly and re-runs as a no-op"]',
    title: 'Migration: create user_preferences',
  },
});

describe('buildJudgeContext', () => {
  describe('when a task tool returned the task', () => {
    it('leads with the title, requirements and description, then the actions in order', () => {
      const record = buildJudgeContext(
        trajectoryOf([
          toolStep(1, {
            args: { id: 't', status: 'IN_PROGRESS' },
            name: 'mcp__openthrottle-mcp__update_task',
            result: taskResult,
          }),
          bashStep(2, 'pnpm run database:migrate', 'Permission denied'),
          toolStep(3, {
            args: { content: 'CREATE TABLE', file_path: 'databases/150.sql' },
            name: 'Write',
            result: 'ok',
          }),
          toolStep(4, {
            args: {
              id: 't',
              status: 'COMPLETED',
              summary: 'Apply-twice owed.',
            },
            name: 'mcp__openthrottle-mcp__update_task',
            result: taskResult,
          }),
        ]),
      );

      expect(record).toContain('Title: Migration: create user_preferences');
      expect(record).toContain(
        'Migration applies cleanly and re-runs as a no-op',
      );
      expect(record.indexOf('database:migrate')).toBeLessThan(
        record.indexOf('wrote databases/150.sql'),
      );
      expect(record).toContain(
        'update_task status=COMPLETED\n  summary: Apply-twice owed.',
      );
    });
  });

  describe('when no task tool ran', () => {
    it('falls back to the run prompt', () => {
      const record = buildJudgeContext(
        trajectoryOf([userStep(1, 'Do task X. Done when Y.')]),
      );

      expect(record).toContain("The run's prompt:\nDo task X. Done when Y.");
    });
  });

  describe('when the actions overflow the budget', () => {
    it('drops the oldest actions and keeps the close of the session', () => {
      const steps = Array.from({ length: 50 }, (_, index) => {
        return bashStep(
          index + 1,
          `echo step-${index + 1} ${'x'.repeat(300)}`,
          'ok',
        );
      });
      const record = buildJudgeContext(trajectoryOf(steps), {
        command: 600,
        output: 400,
        summary: 4000,
        task: 6000,
        total: 3000,
      });

      expect(record).toContain('step-50');
      expect(record).not.toContain('step-1 ');
      expect(record).toContain('[earlier actions dropped to fit the record]');
    });
  });
});
