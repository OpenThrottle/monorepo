import { describe, expect, it, vi } from 'vitest';

import type { LoopOutcome } from '../../types/loop.ts';
import type { RunConventionReviewOptions } from '../runConventionReview.ts';
import { runConventionReview } from '../runConventionReview.ts';
import type { FakeReviewer } from './loop-fakes.ts';
import {
  makeFinding,
  makeReviewer,
  makeWorld,
  reviewed,
} from './loop-fakes.ts';

const COMPLETE: LoopOutcome = { completedTaskIds: ['1'], kind: 'complete' };

const setup = (
  reviewer: FakeReviewer,
  overrides: Partial<RunConventionReviewOptions> = {},
) => {
  const world = makeWorld({ tasks: [] });
  const resetTree = vi.fn(() => Promise.resolve());
  const rerunLoop = vi.fn(() => Promise.resolve(COMPLETE));
  const rerunFinalValidation = vi.fn(() => Promise.resolve('green' as const));
  const options: RunConventionReviewOptions = {
    deps: world.deps,
    mergeBase: 'base',
    planId: 'plan-1',
    rerunFinalValidation,
    rerunLoop,
    resetTree,
    reviewer,
    signal: world.abort.signal,
    skillPath: 'skills/ot-code-review/SKILL.md',
    ...overrides,
  };

  return { options, rerunFinalValidation, rerunLoop, resetTree, world };
};

const followUpLines = (log: readonly string[]): string[] => {
  return log.filter((line) => line.startsWith('followups:'));
};

describe('runConventionReview', () => {
  it('reports a clean pass 1 with suggestions and no fix tasks', async () => {
    const reviewer = makeReviewer([
      reviewed([makeFinding('s1', { severity: 'suggestion' })], ['old.ts:1']),
    ]);
    const { options, rerunLoop, world } = setup(reviewer);
    const result = await runConventionReview(options);

    expect(result.kind).toBe('unchanged');
    expect(result.report).toEqual({
      clean: false,
      kind: 'reviewed',
      outOfScope: ['old.ts:1'],
      stillFiring: [],
      suggestions: [makeFinding('s1', { severity: 'suggestion' })],
    });
    expect(rerunLoop).not.toHaveBeenCalled();
    expect(followUpLines(world.log)).toEqual([]);
    expect(reviewer.inputs).toHaveLength(1);
    expect(reviewer.inputs[0]).toMatchObject({
      mergeBase: 'base',
      model: 'small-model',
      pass: 1,
    });
  });

  it('is clean when nothing was found', async () => {
    const { options } = setup(makeReviewer([reviewed()]));
    const result = await runConventionReview(options);

    expect(result.report).toMatchObject({ clean: true, kind: 'reviewed' });
  });

  it('reopens the plan, creates tasks, reruns, then reviews again with leftovers still firing', async () => {
    const reviewer = makeReviewer([
      reviewed([makeFinding('a'), makeFinding('b')], ['o1']),
      reviewed([makeFinding('b')], ['o1', 'o2']),
    ]);
    const { options, rerunFinalValidation, rerunLoop, world } = setup(reviewer);
    const result = await runConventionReview(options);

    expect(world.log.filter((line) => line.startsWith('plan:'))).toEqual([
      'plan:PENDING',
      'plan:IN_PROGRESS',
    ]);
    expect(followUpLines(world.log)).toEqual([
      'followups:Fix review finding a at src/a.ts:1|Fix review finding b at src/b.ts:1',
    ]);
    expect(rerunLoop).toHaveBeenCalledTimes(1);
    expect(rerunFinalValidation).toHaveBeenCalledTimes(1);
    expect(reviewer.inputs.map((input) => input.pass)).toEqual([1, 2]);
    expect(result).toEqual({
      kind: 'loop',
      outcome: COMPLETE,
      report: {
        clean: false,
        kind: 'reviewed',
        outOfScope: ['o1', 'o2'],
        stillFiring: [makeFinding('b')],
        suggestions: [],
      },
    });
  });

  it('puts findings past the cap in stillFiring and creates no tasks in pass 2', async () => {
    const findings = Array.from({ length: 12 }, (_, index) =>
      makeFinding(`f${index}`),
    );
    const reviewer = makeReviewer([reviewed(findings), reviewed()]);
    const { options, world } = setup(reviewer);
    const result = await runConventionReview(options);

    expect(followUpLines(world.log)).toHaveLength(1);
    expect(result.report).toMatchObject({
      clean: false,
      stillFiring: [makeFinding('f10'), makeFinding('f11')],
    });
  });

  it('reports failed for a failed, missing, malformed, errored or usage-limited pass, and never creates tasks', async () => {
    const passes = [
      { kind: 'missing' },
      { error: 'bad', kind: 'malformed' },
      { kind: 'error', message: 'boom' },
      { kind: 'usage_limited' },
      {
        kind: 'ok',
        result: {
          findings: [makeFinding('a')],
          outOfScope: [],
          reason: 'could not',
          status: 'failed',
        },
      },
    ] as const;

    for (const pass of passes) {
      const { options, rerunLoop, world } = setup(makeReviewer([pass]));
      // Each case is independent and cheap; running them one at a time keeps the order obvious.
      // eslint-disable-next-line no-await-in-loop -- sequential on purpose
      const result = await runConventionReview(options);

      expect(result).toMatchObject({
        kind: 'unchanged',
        report: { kind: 'failed' },
      });
      expect(rerunLoop).not.toHaveBeenCalled();
      expect(followUpLines(world.log)).toEqual([]);
    }
  });

  it('turns a throwing reviewer into a failed report', async () => {
    const reviewer: FakeReviewer = {
      inputs: [],
      review: () => Promise.reject(new Error('spawn failed')),
    };
    const { options } = setup(reviewer);
    const result = await runConventionReview(options);

    expect(result.report).toEqual({
      kind: 'failed',
      reason: 'the reviewer failed: spawn failed',
    });
  });

  it('treats an aborted pass as a cancel', async () => {
    const { options } = setup(makeReviewer([{ kind: 'aborted' }]));
    const result = await runConventionReview(options);

    expect(result).toMatchObject({
      kind: 'loop',
      outcome: { kind: 'cancelled' },
    });
  });

  it('restores HEAD and resets the tree when the reviewer moved it', async () => {
    const reviewer = makeReviewer([reviewed()], () => {
      world.head = { branch: 'other', sha: 'moved' };
    });
    const { options, resetTree, world } = setup(reviewer);

    await runConventionReview(options);

    expect(world.log).toContain('restore:start');
    expect(resetTree).toHaveBeenCalledWith('start');
    expect(
      world.narrations.some((entry) => entry.message.includes('warning')),
    ).toBe(true);
  });

  it('always resets the tree to the recorded sha, without a restore when HEAD held', async () => {
    const { options, resetTree, world } = setup(makeReviewer([reviewed()]));

    await runConventionReview(options);

    expect(resetTree).toHaveBeenCalledWith('start');
    expect(world.log.some((line) => line.startsWith('restore:'))).toBe(false);
  });

  it('skips pass 2 when the rerun loop ends tasks_blocked', async () => {
    const blocked: LoopOutcome = {
      blockedTaskIds: ['x'],
      kind: 'tasks_blocked',
    };
    const reviewer = makeReviewer([reviewed([makeFinding('a')])]);
    const { options, rerunFinalValidation } = setup(reviewer, {
      rerunLoop: () => Promise.resolve(blocked),
    });
    const result = await runConventionReview(options);

    expect(result).toMatchObject({ kind: 'loop', outcome: blocked });
    expect(reviewer.inputs).toHaveLength(1);
    expect(rerunFinalValidation).not.toHaveBeenCalled();
  });

  it('signals a red final validation without pass 2', async () => {
    const reviewer = makeReviewer([reviewed([makeFinding('a')])]);
    const { options } = setup(reviewer, {
      rerunFinalValidation: () => Promise.resolve('red'),
    });
    const result = await runConventionReview(options);

    expect(result.kind).toBe('final_validation_red');
    expect(reviewer.inputs).toHaveLength(1);
  });

  it('cancels when the final validation rerun is aborted', async () => {
    const { options } = setup(makeReviewer([reviewed([makeFinding('a')])]), {
      rerunFinalValidation: () => Promise.resolve('aborted'),
    });
    const result = await runConventionReview(options);

    expect(result).toMatchObject({
      kind: 'loop',
      outcome: { kind: 'cancelled' },
    });
  });

  it('reports failed when pass 2 fails, keeping the loop outcome', async () => {
    const reviewer = makeReviewer([
      reviewed([makeFinding('a')]),
      { kind: 'missing' },
    ]);
    const { options } = setup(reviewer);
    const result = await runConventionReview(options);

    expect(result).toMatchObject({
      kind: 'loop',
      outcome: COMPLETE,
      report: { kind: 'failed' },
    });
  });
});
