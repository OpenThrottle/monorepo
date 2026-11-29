import { describe, expect, it, vi } from 'vitest';

import { runOtLoop } from '../runOtLoop.ts';
import type { FakeWorld } from './loop-fakes.ts';
import { done, GOOD_REASON, makeTask, makeWorld } from './loop-fakes.ts';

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
    planId: 'plan',
    taskId: undefined,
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
