import { describe, expect, it } from 'vitest';

import type { UiVerificationRecord } from '../../types/ui-verification.ts';
import {
  buildUiVerificationSection,
  withUiVerification,
} from '../plan-run-pr-ui-verification.ts';
import { makeUiVerifyPath, makeUiVerifyReport } from './ui-report-fixtures.ts';

const PASSED: UiVerificationRecord = {
  outcome: {
    evidence: ['.ot-loop/evidence/t1/evals.png'],
    reason: 'both held',
    status: 'passed',
  },
  report: makeUiVerifyReport([
    makeUiVerifyPath('/evals', {
      screenshot: '.ot-loop/evidence/t1/evals.png',
    }),
    makeUiVerifyPath('/evals?repo=x', {
      consoleErrors: ['a', 'b'],
      screenshot: '.ot-loop/evidence/t1/evals-filter.png',
    }),
  ]),
  taskId: 't1',
  taskTitle: 'Show the evals toolbar',
  uiLines: [
    'ui: /evals shows the toolbar',
    'ui: /evals?repo=x keeps the filter',
  ],
};

const UNAVAILABLE: UiVerificationRecord = {
  outcome: { evidence: [], reason: 'no browser here', status: 'unavailable' },
  report: undefined,
  taskId: 't2',
  taskTitle: 'Add the runs column',
  uiLines: ['ui: /evals/runs lists a Runs column'],
};

const EXPECTED = `## Browser verification

Screenshots are neither uploaded nor committed; they stay in the run's worktree under \`.ot-loop/evidence/\` until teardown.

### Show the evals toolbar

- status: passed
- ui lines:
  - ui: /evals shows the toolbar
  - ui: /evals?repo=x keeps the filter
- evidence: \`.ot-loop/evidence/t1/evals.png\`, \`.ot-loop/evidence/t1/evals-filter.png\`
- \`/evals\`: passed, 0 console errors
- \`/evals?repo=x\`: passed, 2 console errors

### Add the runs column

- status: unavailable (not browser-verified)
- ui lines:
  - ui: /evals/runs lists a Runs column
- reason: no browser here

Not browser-verified — click through these:

- Add the runs column
  - ui: /evals/runs lists a Runs column`;

describe('buildUiVerificationSection', () => {
  describe('when no task had ui lines', () => {
    it('is undefined', () => {
      expect(buildUiVerificationSection([])).toBeUndefined();
    });
  });

  describe('when the run mixed a passed task with a report and an unavailable one', () => {
    it('renders both and lists only the unavailable one to click through', () => {
      expect(buildUiVerificationSection([PASSED, UNAVAILABLE])).toBe(EXPECTED);
    });
  });

  describe('when every task passed', () => {
    it('has no click-through list', () => {
      expect(buildUiVerificationSection([PASSED])).not.toContain(
        'Not browser-verified',
      );
    });
  });

  describe('when a task failed and was blocked', () => {
    it('says so and gives the reason, without a click-through entry', () => {
      const section = buildUiVerificationSection([
        {
          ...PASSED,
          outcome: {
            evidence: [],
            reason: 'toolbar missing',
            status: 'failed',
          },
          report: undefined,
        },
      ]);

      expect(section).toContain('- status: failed (task blocked)');
      expect(section).toContain('- reason: toolbar missing');
      expect(section).not.toContain('Not browser-verified');
    });
  });

  describe('when a task was recorded twice', () => {
    it('keeps the latest record', () => {
      const section = buildUiVerificationSection([
        { ...UNAVAILABLE, taskId: 't1' },
        PASSED,
      ]);

      expect(section?.match(/^### /gm)).toHaveLength(1);
      expect(section).toContain('- status: passed');
    });
  });
});

describe('withUiVerification', () => {
  it('leaves the body alone without records', () => {
    expect(withUiVerification({ body: 'abc', uiVerifications: [] })).toBe(
      'abc',
    );
  });

  it('appends the section after the body', () => {
    const body = withUiVerification({
      body: '# Summary\n\nS\n',
      uiVerifications: [UNAVAILABLE],
    });

    expect(body.startsWith('# Summary\n\nS\n\n## Browser verification')).toBe(
      true,
    );
  });
});
