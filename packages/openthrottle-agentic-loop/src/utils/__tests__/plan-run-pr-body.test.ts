import { describe, expect, it } from 'vitest';

import type { PlanRunPrTask } from '../plan-run-pr-body.ts';

// Pathological input for CodeQL js/polynomial-redos: the old regex takes about a
// minute on a run this long, well past the suite's test timeout.
const ATTACK_LENGTH = 200_000;
import {
  buildPlanRunPrBody,
  classifyPlanRunPrBody,
  locatePlanRunPrBody,
  parseOnelineLog,
  parseTaskIdTrailers,
  PLAN_RUN_BODY_CLOSE_MARKER,
  PLAN_RUN_BODY_OPEN_MARKER,
  replacePlanRunPrBodyRegion,
  resolvePlanRunPrTitle,
  selectFooterTaskIds,
  wrapPlanRunBody,
} from '../plan-run-pr-body.ts';

const PLAN_ID = '19fceffc-3e3b-4843-8b83-13509573c9f9';
const PLAN = {
  description: undefined,
  summary: undefined,
  title: 'Plan-run PRs draft their body from the branch',
};

const task = (
  id: string,
  status: string,
  summary: string | undefined = undefined,
): PlanRunPrTask => {
  return { id, status, summary, title: `Task ${id}` };
};

describe('parseOnelineLog', () => {
  it('splits sha and subject and skips blank lines', () => {
    expect(parseOnelineLog('abc123 feat: one\n\ndef456 fix(x): two\n')).toEqual(
      [
        { sha: 'abc123', subject: 'feat: one' },
        { sha: 'def456', subject: 'fix(x): two' },
      ],
    );
  });
});

describe('parseTaskIdTrailers', () => {
  it('collects unique Task-Id values only', () => {
    expect(
      parseTaskIdTrailers(
        'Plan-Id: p\nTask-Id: a\n\nTask-Id: b\nTask-Id: a\nnot Task-Id: c\n',
      ),
    ).toEqual(['a', 'b']);
  });
});

describe('selectFooterTaskIds', () => {
  it('keeps COMPLETED tasks not already on the base, in task order', () => {
    expect(
      selectFooterTaskIds({
        rangeTaskIds: [],
        taskIdsOnBase: new Set(['on-main']),
        tasks: [
          task('a', 'COMPLETED'),
          task('blocked', 'BLOCKED'),
          task('on-main', 'COMPLETED'),
          task('b', 'COMPLETED'),
        ],
      }),
    ).toEqual(['a', 'b']);
  });

  it('falls back to the range trailers when OT tasks are unavailable', () => {
    expect(
      selectFooterTaskIds({
        rangeTaskIds: ['from-git'],
        taskIdsOnBase: new Set(),
        tasks: undefined,
      }),
    ).toEqual(['from-git']);
  });
});

describe('resolvePlanRunPrTitle', () => {
  it('keeps the subject of a single commit', () => {
    expect(
      resolvePlanRunPrTitle({
        commits: [{ sha: 'a', subject: 'fix(api): handle nulls' }],
        plan: PLAN,
        planId: PLAN_ID,
      }),
    ).toBe('fix(api): handle nulls');
  });

  it('uses the most significant type and scope with the plan title for several commits', () => {
    expect(
      resolvePlanRunPrTitle({
        commits: [
          { sha: 'c', subject: 'docs(skills): note the contract' },
          {
            sha: 'b',
            subject: 'feat(openthrottle-agentic-loop): draft bodies',
          },
          { sha: 'a', subject: 'fix(openthrottle-agentic-loop): base range' },
        ],
        plan: PLAN,
        planId: PLAN_ID,
      }),
    ).toBe(
      'feat(openthrottle-agentic-loop): plan-run PRs draft their body from the branch',
    );
  });

  it('carries a breaking marker from any commit', () => {
    expect(
      resolvePlanRunPrTitle({
        commits: [
          { sha: 'b', subject: 'fix!: drop the flag' },
          { sha: 'a', subject: 'chore: tidy' },
        ],
        plan: { ...PLAN, title: 'OT plan output.' },
        planId: PLAN_ID,
      }),
    ).toBe('fix!: OT plan output');
  });

  it('falls back to the tip subject without a plan, and to a plan default without commits', () => {
    const commits = [
      { sha: 'b', subject: 'feat: two' },
      { sha: 'a', subject: 'feat: one' },
    ];
    expect(
      resolvePlanRunPrTitle({ commits, plan: undefined, planId: PLAN_ID }),
    ).toBe('feat: two');
    expect(
      resolvePlanRunPrTitle({ commits: [], plan: PLAN, planId: PLAN_ID }),
    ).toBe('chore: complete plan 19fceffc');
  });
});

describe('buildPlanRunPrBody', () => {
  const template = `# Summary\n\n**TODO:** Describe the changes in this PR.\n\n## Testing\n\n- [ ] Pipelines should be passing\n- [ ] **TODO:** Provide steps to test the changes fully\n`;

  it('fills the first TODO line as the summary, whatever it says', () => {
    const body = buildPlanRunPrBody({
      commits: [],
      footerTaskIds: [],
      plan: PLAN,
      planId: PLAN_ID,
      review: undefined,
      tasks: [],
      template: `# Summary\n\n**TODO:** What changed and why.\n\n## Testing\n\n- [ ] Pipelines should be passing\n`,
      uiVerifications: [],
    });

    expect(body).not.toContain('TODO');
    expect(body.match(/^#+ Summary$/gm)).toHaveLength(1);
  });

  it('drops the testing TODO and keeps the pipelines line when no task has a summary', () => {
    const body = buildPlanRunPrBody({
      commits: [{ sha: 'a1', subject: 'feat: one' }],
      footerTaskIds: ['t1'],
      plan: PLAN,
      planId: PLAN_ID,
      review: undefined,
      tasks: [task('t1', 'COMPLETED')],
      template,
      uiVerifications: [],
    });

    expect(body).not.toContain('TODO');
    expect(body).toContain('- [ ] Pipelines should be passing');
    expect(body).not.toContain('- [ ] Check');
  });

  it('lists every unfinished task (pending, queued, in progress, blocked) under Not delivered', () => {
    const body = buildPlanRunPrBody({
      commits: [],
      footerTaskIds: [],
      plan: PLAN,
      planId: PLAN_ID,
      review: undefined,
      tasks: [
        task('done', 'COMPLETED'),
        task('pending', 'PENDING'),
        task('queued', 'QUEUED'),
        task('working', 'IN_PROGRESS'),
        task('blocked', 'BLOCKED'),
      ],
      template,
      uiVerifications: [],
    });

    expect(body).toContain('### Not delivered');
    expect(body).toContain('- Task pending (PENDING)');
    expect(body).toContain('- Task queued (QUEUED)');
    expect(body).toContain('- Task working (IN_PROGRESS)');
    expect(body).toContain('- Task blocked (BLOCKED)');
    expect(body).not.toContain('- Task done (');
  });

  it('turns completed task summaries into testing steps', () => {
    const body = buildPlanRunPrBody({
      commits: [],
      footerTaskIds: [],
      plan: PLAN,
      planId: PLAN_ID,
      review: undefined,
      tasks: [
        task('t1', 'COMPLETED', '\n- Run the finalize suite\nmore detail'),
      ],
      template,
      uiVerifications: [],
    });

    expect(body).toContain('- [ ] Check Task t1: Run the finalize suite');
    expect(body).toContain('- Task t1 — Run the finalize suite');
  });

  it('appends a Summary section when the template has no summary TODO', () => {
    const body = buildPlanRunPrBody({
      commits: [{ sha: 'a1', subject: 'feat: one' }],
      footerTaskIds: [],
      plan: undefined,
      planId: PLAN_ID,
      review: undefined,
      tasks: [],
      template: '## Notes\n',
      uiVerifications: [],
    });

    expect(body).toContain('## Notes\n\n## Summary');
    expect(body).toContain(`Plan \`${PLAN_ID}\` run.`);
  });

  it('ends with the footer block inside the host markers', () => {
    const body = buildPlanRunPrBody({
      commits: [],
      footerTaskIds: ['t1', 't2'],
      plan: PLAN,
      planId: PLAN_ID,
      review: undefined,
      tasks: [],
      template,
      uiVerifications: [],
    });

    expect(body.startsWith(`${PLAN_RUN_BODY_OPEN_MARKER}\n`)).toBe(true);
    expect(body).toMatch(
      new RegExp(
        `\\n\\nPlan-Id: ${PLAN_ID}\\nTask-Id: t1\\nTask-Id: t2\\n<!-- ot:plan-run-digest sha256:[0-9a-f]{64} -->\\n${PLAN_RUN_BODY_CLOSE_MARKER.replace('/', '\\/')}\\n$`,
      ),
    );
    expect(classifyPlanRunPrBody(body)).toBe('host');
  });

  describe('browser verification', () => {
    const record = {
      outcome: {
        evidence: ['.ot-loop/evidence/t1/a.png'],
        reason: 'held',
        status: 'passed' as const,
      },
      report: undefined,
      taskId: 't1',
      taskTitle: 'Show the toolbar',
      uiLines: ['ui: /evals shows the toolbar'],
    };
    const build = (uiVerifications: (typeof record)[]) => {
      return buildPlanRunPrBody({
        commits: [],
        footerTaskIds: ['t1'],
        plan: PLAN,
        planId: PLAN_ID,
        review: undefined,
        tasks: [],
        template,
        uiVerifications,
      });
    };

    it('adds the section before the footer when a task had ui lines', () => {
      const body = build([record]);

      expect(body).toContain('## Browser verification');
      expect(body.indexOf('## Browser verification')).toBeLessThan(
        body.indexOf('Plan-Id:'),
      );
    });

    it('adds no section when no task had ui lines', () => {
      expect(build([])).not.toContain('Browser verification');
    });
  });
});

describe('classifyPlanRunPrBody', () => {
  const hostBody = wrapPlanRunBody('# Summary\n\nHost text.\n\nPlan-Id: p');

  it('treats an empty or whitespace body as empty', () => {
    expect(classifyPlanRunPrBody('  \n')).toBe('empty');
  });

  it('recognises an untouched host body, even with CRLF line endings', () => {
    expect(classifyPlanRunPrBody(hostBody)).toBe('host');
    expect(classifyPlanRunPrBody(hostBody.replace(/\n/g, '\r\n'))).toBe('host');
  });

  it('treats an edit inside the markers as human-edited', () => {
    expect(classifyPlanRunPrBody(hostBody.replace('Host text.', 'Mine.'))).toBe(
      'edited',
    );
  });

  it('ignores a bot footer appended after the markers', () => {
    expect(
      classifyPlanRunPrBody(
        `${hostBody}\n<!-- codesmith:footer -->\nReviewed by a bot.\n<!-- /codesmith:footer -->\n`,
      ),
    ).toBe('host');
  });

  it('ignores any unknown bot block above or below the markers', () => {
    const botBlock = `<!-- some-future-bot:summary -->\n🤖 Made with a tool.\n<!-- /some-future-bot:summary -->`;

    expect(classifyPlanRunPrBody(`${botBlock}\n\n${hostBody}`)).toBe('host');
    expect(classifyPlanRunPrBody(`${hostBody}\n${botBlock}`)).toBe('host');
  });

  it('ignores human prose above or below the markers', () => {
    expect(classifyPlanRunPrBody(`Intro.\n${hostBody}Outro.`)).toBe('host');
  });

  it('treats a body without markers as edited', () => {
    expect(classifyPlanRunPrBody('# Summary\n\nWritten by hand.')).toBe(
      'edited',
    );
  });

  it('treats two marked blocks as edited', () => {
    expect(classifyPlanRunPrBody(`${hostBody}\n${hostBody}`)).toBe('edited');
  });

  it('treats unbalanced markers as edited', () => {
    expect(
      classifyPlanRunPrBody(hostBody.replace(PLAN_RUN_BODY_CLOSE_MARKER, '')),
    ).toBe('edited');
    expect(
      classifyPlanRunPrBody(hostBody.replace(PLAN_RUN_BODY_OPEN_MARKER, '')),
    ).toBe('edited');
    expect(
      classifyPlanRunPrBody(
        `${hostBody}\n${PLAN_RUN_BODY_OPEN_MARKER}\nA stray opener.`,
      ),
    ).toBe('edited');
  });

  it('treats markers in the wrong order, or not on their own line, as edited', () => {
    expect(
      classifyPlanRunPrBody(
        `${PLAN_RUN_BODY_CLOSE_MARKER}\nHost text.\n${PLAN_RUN_BODY_OPEN_MARKER}\n`,
      ),
    ).toBe('edited');
    expect(classifyPlanRunPrBody(`Inline: ${hostBody}`)).toBe('edited');
  });

  it('treats a block with its digest line removed as edited', () => {
    expect(
      classifyPlanRunPrBody(
        hostBody.replace(/<!-- ot:plan-run-digest [^>]*-->\n/, ''),
      ),
    ).toBe('edited');
  });
});

describe('replacePlanRunPrBodyRegion', () => {
  const oldBlock = wrapPlanRunBody('# Summary\n\nOld host text.');
  const newBlock = wrapPlanRunBody('# Summary\n\nNew host text.');

  const refresh = (current: string): string => {
    const region = locatePlanRunPrBody(current);

    if (region.owner === 'edited') {
      throw new Error('expected a refreshable body');
    }

    return replacePlanRunPrBodyRegion({ region, replacement: newBlock });
  };

  it('replaces an empty body outright', () => {
    expect(refresh('')).toBe(newBlock);
  });

  it('replaces only the marked region, keeping a bot footer byte for byte', () => {
    const footer = `\n<!-- codesmith:footer -->\r\nReviewed.  \n<!-- /codesmith:footer -->\n`;

    expect(refresh(`${oldBlock}${footer}`)).toBe(
      `${newBlock.trimEnd()}\n${footer}`,
    );
  });

  it('keeps human prose above and below the block', () => {
    const refreshed = refresh(`Above.\n\n${oldBlock}\nBelow.`);

    expect(refreshed).toBe(`Above.\n\n${newBlock}\nBelow.`);
    expect(classifyPlanRunPrBody(refreshed)).toBe('host');
  });

  it('is stable across repeated refreshes', () => {
    const once = refresh(`${oldBlock}\nBelow.\n`);

    expect(refresh(once)).toBe(once);
  });

  it('reports an inner edit as edited, so it is never replaced', () => {
    expect(
      locatePlanRunPrBody(oldBlock.replace('Old host text.', 'Mine.')).owner,
    ).toBe('edited');
  });
});

describe('replacePlanRunPrBodyRegion trailing newlines', () => {
  const region = locatePlanRunPrBody(
    `Above.\n${wrapPlanRunBody('# Summary')}Below.`,
  );

  const replaceWith = (replacement: string): string => {
    if (region.owner !== 'host') {
      throw new Error('expected a host-owned body');
    }

    return replacePlanRunPrBodyRegion({ region, replacement });
  };

  it('drops every trailing newline of the replacement, and nothing else', () => {
    expect(replaceWith('NEW\n\n\n')).toBe(replaceWith('NEW'));
    expect(replaceWith('NEW \r\n')).toBe(replaceWith('NEW \r'));
    expect(replaceWith('NEW')).toContain('NEW');
  });

  it('stays linear on a long newline run before a non-newline suffix', () => {
    const replacement = `a${'\n'.repeat(ATTACK_LENGTH)}b`;

    expect(replaceWith(replacement)).toContain(replacement);
  });
});
