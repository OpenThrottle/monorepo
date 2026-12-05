import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UiVerificationRecord } from '../../types/ui-verification.ts';
import { runOtLoop } from '../runOtLoop.ts';
import type { FakeWorld } from './loop-fakes.ts';
import {
  done,
  GOOD_REASON,
  makeTask,
  makeWorld,
  statusOf,
} from './loop-fakes.ts';
import { makeUiVerifyPath, makeUiVerifyReport } from './ui-report-fixtures.ts';

const makeBlockedWorld = (): FakeWorld => {
  return makeWorld({
    tasks: [makeTask('1')],
    worker: () => done({ status: 'blocked' }),
  });
};

const run = (world: FakeWorld) => {
  return runOtLoop({
    deps: world.deps,
    maxRetries: undefined,
    mcpServerNames: [],
    planId: 'plan',
    taskId: undefined,
    uiRecords: [],
  });
};

describe('runTask blocked summary', () => {
  describe('when the task left changes behind', () => {
    it('keeps the worker reason and names the saved patch', async () => {
      const world = makeBlockedWorld();

      vi.spyOn(world.deps.git, 'discardTaskChanges').mockResolvedValue({
        statSummary: 'README.md | 1 +',
      });
      const updateTask = vi.spyOn(world.deps.client, 'updateTask');

      await run(world);

      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'BLOCKED',
          summary: expect.stringContaining(GOOD_REASON),
        }),
      );
      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({
          summary: expect.stringContaining('.ot-loop/patches/1.patch'),
        }),
      );
    });
  });

  describe('when there was nothing to discard', () => {
    it('leaves the worker reason as the summary', async () => {
      const world = makeBlockedWorld();
      const updateTask = vi.spyOn(world.deps.client, 'updateTask');

      await run(world);

      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'BLOCKED', summary: GOOD_REASON }),
      );
    });
  });
});

const UI_REQUIREMENTS = [
  'Plain criterion',
  'ui: /evals shows the toolbar',
  'ui: /evals?x=1 keeps the filter',
];

const verification = (
  status: 'failed' | 'passed' | 'unavailable',
  reason: string,
) => {
  return {
    evidence: ['.ot-loop/evidence/1/a.png'],
    kind: 'ui' as const,
    reason,
    status,
  };
};

const makeUiWorld = (
  worker: Parameters<typeof makeWorld>[0]['worker'],
  requirements: readonly string[] = UI_REQUIREMENTS,
): FakeWorld => {
  return makeWorld({
    tasks: [makeTask('1', { requirements })],
    worker,
  });
};

const lastUpdate = (world: FakeWorld) => {
  const updateTask = vi.spyOn(world.deps.client, 'updateTask');

  return updateTask;
};

describe('runTask UI verification', () => {
  describe('when verification passed', () => {
    it('completes and ends the summary with the verified line', async () => {
      const world = makeUiWorld(() =>
        done({ verification: verification('passed', 'both held') }),
      );
      const updateTask = lastUpdate(world);
      const outcome = await run(world);

      expect(outcome).toEqual({ completedTaskIds: ['1'], kind: 'complete' });
      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'COMPLETED',
          summary: `${GOOD_REASON}\nBrowser-verified: 2 ui line(s)`,
        }),
      );
    });
  });

  describe('when verification is unavailable', () => {
    it('completes and ends the summary with the not-verified line', async () => {
      const world = makeUiWorld(() =>
        done({ verification: verification('unavailable', 'no browser here') }),
      );
      const updateTask = lastUpdate(world);

      await run(world);

      expect(statusOf(world, '1')).toBe('COMPLETED');
      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({
          summary: `${GOOD_REASON}\nNot browser-verified: no browser here`,
        }),
      );
    });
  });

  describe('when the worker reported no verification', () => {
    it('completes as unavailable with a fixed reason', async () => {
      const world = makeUiWorld(() => done());
      const updateTask = lastUpdate(world);

      await run(world);

      expect(statusOf(world, '1')).toBe('COMPLETED');
      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({
          summary: `${GOOD_REASON}\nNot browser-verified: worker reported no verification`,
        }),
      );
    });
  });

  describe('when the task has no ui lines', () => {
    it('ignores a failed verification field', async () => {
      const world = makeUiWorld(
        () => done({ verification: verification('failed', 'ignored') }),
        ['Plain criterion'],
      );
      const updateTask = lastUpdate(world);

      await run(world);

      expect(statusOf(world, '1')).toBe('COMPLETED');
      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({ summary: GOOD_REASON }),
      );
      expect(world.workerInputs).toHaveLength(1);
    });
  });

  describe('when verification failed', () => {
    it('retries with the reason and evidence, without running validation', async () => {
      let calls = 0;
      const world = makeUiWorld(() => {
        calls += 1;

        return calls === 1
          ? done({ verification: verification('failed', 'toolbar missing') })
          : done({ verification: verification('passed', 'fixed') });
      });

      await run(world);

      expect(statusOf(world, '1')).toBe('COMPLETED');
      expect(world.workerInputs[1]?.previousFailure).toEqual({
        evidence: ['.ot-loop/evidence/1/a.png'],
        kind: 'ui-verification',
        reason: 'toolbar missing',
      });
      expect(world.log.filter((entry) => entry === 'validate')).toHaveLength(1);
    });

    it('blocks after the last retry with the reason in the summary', async () => {
      const world = makeUiWorld(() =>
        done({ verification: verification('failed', 'toolbar missing') }),
      );
      const updateTask = lastUpdate(world);
      const outcome = await run(world);

      expect(outcome).toEqual({
        blockedTaskIds: ['1'],
        kind: 'tasks_blocked',
      });
      expect(world.workerInputs).toHaveLength(3);
      expect(world.log).not.toContain('validate');
      expect(world.log).not.toContain('commit');
      expect(updateTask).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'BLOCKED',
          summary: 'ui verification failed after 3 attempts: toolbar missing',
        }),
      );
    });
  });
});

describe('runTask UI verification narration', () => {
  let evidenceDir = '';

  beforeEach(async () => {
    evidenceDir = await mkdtemp(join(tmpdir(), 'ui-evidence-'));
  });

  afterEach(async () => {
    await rm(evidenceDir, { force: true, recursive: true });
  });

  const runWithEvidence = async (
    world: FakeWorld,
  ): Promise<UiVerificationRecord[]> => {
    const uiRecords: UiVerificationRecord[] = [];

    await runOtLoop({
      deps: {
        ...world.deps,
        ui: {
          verificationFor: () => {
            return Promise.resolve({
              baseUrl: 'http://localhost:7460',
              evidenceDir,
              evidenceRelativeDir: '.ot-loop/evidence/1',
              kind: 'available',
              storageStatePath: undefined,
              verifyCommand: undefined,
            });
          },
        },
      },
      maxRetries: 0,
      mcpServerNames: [],
      planId: 'plan',
      taskId: undefined,
      uiRecords,
    });

    return uiRecords;
  };

  const uiNarrations = (world: FakeWorld): string[] => {
    return world.narrations
      .filter((entry) => entry.message.startsWith('ui verify:'))
      .map((entry) => `${entry.taskId}|${entry.message}`);
  };

  const writeReport = (): Promise<void> => {
    return writeFile(
      join(evidenceDir, 'report.json'),
      JSON.stringify(
        makeUiVerifyReport([
          makeUiVerifyPath('/a', { consoleErrors: ['x'] }),
          makeUiVerifyPath('/b', { passed: false }),
        ]),
      ),
      'utf8',
    );
  };

  it('narrates passed with the ui line count, tagged with the task', async () => {
    const world = makeUiWorld(() =>
      done({ verification: verification('passed', 'held') }),
    );

    await runWithEvidence(world);

    expect(uiNarrations(world)).toEqual(['1|ui verify: passed — 2 ui line(s)']);
  });

  it('appends the report counts when the evidence dir has a report.json', async () => {
    await writeReport();
    const world = makeUiWorld(() =>
      done({ verification: verification('passed', 'held') }),
    );
    const records = await runWithEvidence(world);

    expect(uiNarrations(world)).toEqual([
      '1|ui verify: passed — 2 ui line(s), 1/2 paths, 1 console errors',
    ]);
    expect(records[0]?.report?.paths).toHaveLength(2);
  });

  it('ignores a malformed report.json', async () => {
    await writeFile(join(evidenceDir, 'report.json'), '{nope', 'utf8');
    const world = makeUiWorld(() =>
      done({ verification: verification('passed', 'held') }),
    );
    const records = await runWithEvidence(world);

    expect(uiNarrations(world)).toEqual(['1|ui verify: passed — 2 ui line(s)']);
    expect(records[0]?.report).toBeUndefined();
  });

  it('narrates unavailable with its reason, and records it with the ui lines', async () => {
    const world = makeUiWorld(() =>
      done({ verification: verification('unavailable', 'no browser here') }),
    );
    const records = await runWithEvidence(world);

    expect(uiNarrations(world)).toEqual([
      '1|ui verify: unavailable — no browser here',
    ]);
    expect(records).toEqual([
      {
        outcome: expect.objectContaining({ status: 'unavailable' }),
        report: undefined,
        taskId: '1',
        taskTitle: 'Task 1',
        uiLines: [
          'ui: /evals shows the toolbar',
          'ui: /evals?x=1 keeps the filter',
        ],
      },
    ]);
  });

  it('narrates failed with the attempt and the first reason line, and records the block', async () => {
    await writeReport();
    const world = makeUiWorld(() =>
      done({ verification: verification('failed', 'toolbar missing\nmore') }),
    );
    const records = await runWithEvidence(world);

    expect(uiNarrations(world)).toEqual([
      '1|ui verify: failed (attempt 1) — toolbar missing, 1/2 paths, 1 console errors',
    ]);
    expect(records[0]?.outcome.status).toBe('failed');
  });

  it('narrates nothing and records nothing for a task without ui lines', async () => {
    const world = makeUiWorld(() => done(), ['Plain criterion']);
    const records = await runWithEvidence(world);

    expect(uiNarrations(world)).toEqual([]);
    expect(records).toEqual([]);
  });
});
