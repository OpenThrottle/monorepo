import { describe, expect, it } from 'vitest';

import {
  REVIEW_PR_BLOCK_HEADING,
  REVIEW_PR_CLEAN_LINE,
  REVIEW_PR_DID_NOT_RUN_PREFIX,
  REVIEW_PR_FOCUS_HEADING,
  REVIEW_PR_OUT_OF_SCOPE_LABEL,
  REVIEW_PR_STILL_FIRING_LABEL,
} from '../../data/review.ts';
import type {
  ConventionReviewReport,
  ReviewFinding,
} from '../../types/review.ts';
import {
  buildPlanRunPrBody,
  PLAN_RUN_BODY_CLOSE_MARKER,
  PLAN_RUN_BODY_OPEN_MARKER,
} from '../plan-run-pr-body.ts';
import {
  buildConventionReviewBlock,
  insertConventionReviewBlock,
  withConventionReview,
} from '../plan-run-pr-review.ts';

const suggestion: ReviewFinding = {
  id: 'name-01',
  location: 'src/a.ts:3',
  message: 'Rename it.',
  rule: 'docs/monorepo/code-style.md#naming',
  severity: 'suggestion',
};
const firing: ReviewFinding = {
  id: 'dup-02',
  location: 'src/b.ts:9',
  message: 'Use the shared helper.',
  rule: null,
  severity: 'fix_before_pr',
};
const reviewed = (
  overrides: Partial<Extract<ConventionReviewReport, { kind: 'reviewed' }>>,
): ConventionReviewReport => {
  return {
    clean: false,
    kind: 'reviewed',
    outOfScope: [],
    stillFiring: [],
    suggestions: [],
    ...overrides,
  };
};

describe('buildConventionReviewBlock', () => {
  it('says clean for a clean report with nothing out of scope', () => {
    expect(buildConventionReviewBlock(reviewed({ clean: true }))).toBe(
      `${REVIEW_PR_BLOCK_HEADING}\n\n${REVIEW_PR_CLEAN_LINE}`,
    );
  });

  it('lists suggestions, then still firing, then out of scope, in the skill line format', () => {
    const block = buildConventionReviewBlock(
      reviewed({
        outOfScope: ['src/c.ts:1 · place-01 · pre-existing'],
        stillFiring: [firing],
        suggestions: [suggestion],
      }),
    );

    expect(block).toContain(
      '- `src/a.ts:3` · name-01 · suggestion · Rename it. ([rule](docs/monorepo/code-style.md#naming))',
    );
    expect(block).toContain(
      '- `src/b.ts:9` · dup-02 · **fix before PR** · Use the shared helper.\n',
    );
    expect(block).not.toContain('Use the shared helper. (');
    expect(block.indexOf('name-01')).toBeLessThan(
      block.indexOf(REVIEW_PR_STILL_FIRING_LABEL),
    );
    expect(block.indexOf(REVIEW_PR_STILL_FIRING_LABEL)).toBeLessThan(
      block.indexOf(REVIEW_PR_OUT_OF_SCOPE_LABEL),
    );
    expect(block).toContain('- src/c.ts:1 · place-01 · pre-existing');
  });

  it.each([
    { kind: 'failed', reason: 'timed out' },
    { kind: 'skipped', reason: 'task mode' },
  ] as const)('says a $kind review did not run, with its reason', (report) => {
    expect(buildConventionReviewBlock(report)).toBe(
      `${REVIEW_PR_BLOCK_HEADING}\n\n${REVIEW_PR_DID_NOT_RUN_PREFIX}${report.reason}`,
    );
  });
});

describe('insertConventionReviewBlock', () => {
  const block = `${REVIEW_PR_BLOCK_HEADING}\n\nBLOCK`;

  it('places the block after the Review focus content and before the next h2', () => {
    const body = `# Summary\n\nS\n\n${REVIEW_PR_FOCUS_HEADING}\n\n<!-- hint -->\n\n## Follow-ups\n\n- [ ] x\n`;
    const result = insertConventionReviewBlock({ block, body });

    expect(result.indexOf('<!-- hint -->')).toBeLessThan(result.indexOf(block));
    expect(result.indexOf(block)).toBeLessThan(result.indexOf('## Follow-ups'));
    expect(result.match(/^## Review focus$/gm)).toHaveLength(1);
  });

  it('keeps the block inside the last section when Review focus is last', () => {
    const result = insertConventionReviewBlock({
      block,
      body: `# Summary\n\nS\n\n${REVIEW_PR_FOCUS_HEADING}\n\nnotes\n`,
    });

    expect(result.trimEnd().endsWith(block)).toBe(true);
  });

  it('appends a Review focus section when there is none', () => {
    const result = insertConventionReviewBlock({
      block,
      body: '# Summary\n\nS\n\n## Testing\n\n- [ ] t\n',
    });

    expect(result.match(/^## Review focus$/gm)).toHaveLength(1);
    expect(result.trimEnd().endsWith(block)).toBe(true);
  });

  it('leaves the body alone when there is no review', () => {
    expect(withConventionReview({ body: 'abc', review: undefined })).toBe(
      'abc',
    );
  });
});

// The sections of `.github/pull_request_template.md` that matter here, in the repo's own order.
const REPO_TEMPLATE = `# Summary

**TODO:** Describe the changes in this PR.

## Testing

- [ ] Pipelines should be passing
- [ ] **TODO:** Provide steps to test the changes fully

## Review focus

<!-- Where a reviewer should look hardest. -->

## Follow-ups

- [ ] Out-of-scope work found here is filed as its own OT plan
`;

describe('buildPlanRunPrBody with a review', () => {
  const params = {
    commits: [],
    footerTaskIds: ['t1'],
    plan: undefined,
    planId: 'plan-1',
    tasks: [],
  };

  it('adds no block for an undefined review', () => {
    const body = buildPlanRunPrBody({
      ...params,
      review: undefined,
      template: '# Summary\n\n**TODO:** x\n',
      uiVerifications: [],
    });

    expect(body).not.toContain(REVIEW_PR_BLOCK_HEADING);
  });

  it('puts the block under the repo template Review focus, inside the markers and before the footer', () => {
    const body = buildPlanRunPrBody({
      ...params,
      review: reviewed({ clean: true }),
      template: REPO_TEMPLATE,
      uiVerifications: [],
    });
    const focus = body.indexOf(REVIEW_PR_FOCUS_HEADING);
    const block = body.indexOf(REVIEW_PR_BLOCK_HEADING);

    expect(body.indexOf(PLAN_RUN_BODY_OPEN_MARKER)).toBeLessThan(focus);
    expect(focus).toBeLessThan(block);
    expect(block).toBeLessThan(body.indexOf('## Follow-ups'));
    expect(body.indexOf('## Follow-ups')).toBeLessThan(
      body.indexOf('Plan-Id: plan-1'),
    );
    expect(body.indexOf('Plan-Id: plan-1')).toBeLessThan(
      body.indexOf(PLAN_RUN_BODY_CLOSE_MARKER),
    );
  });

  it('appends Review focus when the template has none, before the footer', () => {
    const body = buildPlanRunPrBody({
      ...params,
      review: { kind: 'skipped', reason: 'task mode' },
      template: '# Summary\n\n**TODO:** x\n',
      uiVerifications: [],
    });

    expect(body.match(/^## Review focus$/gm)).toHaveLength(1);
    expect(body.indexOf(REVIEW_PR_BLOCK_HEADING)).toBeLessThan(
      body.indexOf('Plan-Id: plan-1'),
    );
  });
});
