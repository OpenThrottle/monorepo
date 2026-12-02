import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { ReviewPassInput } from '@openthrottle/openthrottle-agentic-loop';
import { prepareResultDir } from '@openthrottle/openthrottle-agentic-loop';
import type {
  DriverInvocationConfig,
  RunDriverOptions,
} from '@openthrottle/openthrottle-drivers';
import { getDriver } from '@openthrottle/openthrottle-drivers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  OtLoopRunDriver,
  PlanOutputChunk,
  PlanOutputWriter,
} from './ot-loop.types.ts';
import { buildWorkerEnv } from './ot-loop.utils.ts';
import { createOtLoopReviewRunner } from './ot-loop-review-runner.factory.ts';

const GOOD_RESULT = JSON.stringify({
  findings: [
    {
      id: 'dup-02',
      location: 'a.ts:1',
      message: 'm',
      rule: null,
      severity: 'fix_before_pr',
    },
  ],
  outOfScope: [],
  reason: 'Reviewed it.',
  status: 'reviewed',
  version: 1,
});
const FIFTEEN_MINUTES = 15 * 60 * 1000;

describe('createOtLoopReviewRunner', () => {
  let cwd: string;
  const written: PlanOutputChunk[] = [];
  const output: PlanOutputWriter = {
    settled: async () => undefined,
    write: (chunk) => {
      written.push(chunk);
    },
  };
  const onUsageLimit = vi.fn();
  let seen: DriverInvocationConfig | undefined;

  const build = (
    runDriver: OtLoopRunDriver,
    timeout: { readonly ms: number | undefined } = { ms: 5000 },
  ) => {
    return createOtLoopReviewRunner({
      cwd,
      driver: getDriver('claude'),
      effort: 'high',
      env: buildWorkerEnv('read-only-jwt'),
      onUsageLimit,
      output,
      planId: 'plan-1',
      planRunId: 'run-1',
      pluginDirs: ['/ot/plugins/openthrottle-workflow'],
      repoAgentConfig: { kind: 'isolated', mcpServerNames: [], mcpServers: {} },
      runDriver,
      timeoutMs: timeout.ms,
    });
  };
  const input = (
    signal: AbortSignal = new AbortController().signal,
  ): ReviewPassInput => {
    return {
      mergeBase: 'abc123',
      model: 'opus',
      pass: 2,
      signal,
      skillPath: 'skills/ot-code-review/SKILL.md',
    };
  };
  const driverThat = (
    behave: (
      config: DriverInvocationConfig,
      options: RunDriverOptions,
    ) => Promise<string> | string,
  ): OtLoopRunDriver => {
    return async (_driver, config, options) => {
      seen = config;

      return behave(config, options);
    };
  };
  const reviewPath = (): string => {
    return join(cwd, '.ot-loop', 'review.json');
  };

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'ot-loop-review-'));
    await prepareResultDir(cwd);
    written.length = 0;
    seen = undefined;
    onUsageLimit.mockClear();
  });

  afterEach(async () => {
    await rm(cwd, { force: true, recursive: true });
  });

  it('runs the driver in the worktree with the review prompt, a taskless run identity and the routed model', async () => {
    const runner = build(
      driverThat(async (_config, options) => {
        options.onExit?.(0);
        await writeFile(reviewPath(), GOOD_RESULT);

        return 'done';
      }),
    );

    await runner.review(input());

    expect(seen).toMatchObject({
      cwd,
      effort: 'high',
      iteration: 2,
      model: 'opus',
      pluginDirs: ['/ot/plugins/openthrottle-workflow'],
      repoAgentConfig: { kind: 'isolated', mcpServerNames: [], mcpServers: {} },
    });
    expect(seen?.env).toMatchObject({
      OPENTHROTTLE_MCP_AUTH_TOKEN: 'read-only-jwt',
      OPENTHROTTLE_PLAN_ID: 'plan-1',
      OPENTHROTTLE_PLAN_RUN_ID: 'run-1',
      OPENTHROTTLE_TASK_ID: '',
    });
    expect(seen?.prompt).toContain('git diff abc123...HEAD');
    expect(seen?.prompt).toContain('skills/ot-code-review/SKILL.md');
  });

  it('returns the parsed review file and deletes it', async () => {
    const runner = build(
      driverThat(async (_config, options) => {
        options.onExit?.(0);
        await writeFile(reviewPath(), GOOD_RESULT);

        return 'done';
      }),
    );

    expect(await runner.review(input())).toMatchObject({
      kind: 'ok',
      result: { status: 'reviewed' },
    });
    await expect(readFile(reviewPath())).rejects.toThrow();
  });

  it('deletes a stale review file before the pass', async () => {
    await writeFile(reviewPath(), GOOD_RESULT);

    const runner = build(
      driverThat((_config, options) => {
        options.onExit?.(0);

        return 'finished without writing';
      }),
    );

    expect(await runner.review(input())).toEqual({ kind: 'missing' });
  });

  it('reports a malformed review file', async () => {
    const runner = build(
      driverThat(async (_config, options) => {
        options.onExit?.(0);
        await writeFile(reviewPath(), '{nope');

        return 'done';
      }),
    );

    expect(await runner.review(input())).toMatchObject({ kind: 'malformed' });
  });

  it('streams output to plan output with no task id', async () => {
    const runner = build(
      driverThat((config, options) => {
        config.onChunk?.({ data: 'reviewing', stream: 'stdout' });
        options.onExit?.(0);

        return 'done';
      }),
    );

    await runner.review(input());

    expect(written).toEqual([
      {
        attempt: undefined,
        kind: 'worker',
        taskId: undefined,
        text: 'reviewing',
      },
    ]);
  });

  describe('timeout', () => {
    it('is the lower of 15 minutes and the iteration timeout', async () => {
      await build(
        driverThat(() => 'x'),
        { ms: 5000 },
      ).review(input());
      expect(seen?.timeoutMs).toBe(5000);

      await build(
        driverThat(() => 'x'),
        { ms: 2 * FIFTEEN_MINUTES },
      ).review(input());
      expect(seen?.timeoutMs).toBe(FIFTEEN_MINUTES);
    });

    it('defaults to 15 minutes when the run sets none', async () => {
      await build(
        driverThat(() => 'x'),
        { ms: undefined },
      ).review(input());

      expect(seen?.timeoutMs).toBe(FIFTEEN_MINUTES);
    });
  });

  describe('classification', () => {
    it('aborted wins over the error sentinel', async () => {
      const controller = new AbortController();
      const runner = build(
        driverThat(() => {
          controller.abort();

          return '<promise>ERROR</promise>';
        }),
      );

      expect(await runner.review(input(controller.signal))).toEqual({
        kind: 'aborted',
      });
    });

    it('a driver that rejects after an abort is aborted', async () => {
      const controller = new AbortController();
      const runner = build(
        driverThat(() => {
          controller.abort();

          return Promise.reject(new Error('killed'));
        }),
      );

      expect(await runner.review(input(controller.signal))).toEqual({
        kind: 'aborted',
      });
    });

    it('reports a usage limit and hands it to the service', async () => {
      const limit = { rateLimitType: 'five_hour', resetsAt: null };
      const runner = build(
        driverThat((_config, options) => {
          options.onUsageLimit?.(limit);
          options.onExit?.(0);

          return 'limited';
        }),
      );

      expect(await runner.review(input())).toEqual({ kind: 'usage_limited' });
      expect(onUsageLimit).toHaveBeenCalledWith(limit);
    });

    it('reports the error sentinel, a non-zero exit and a launch failure as errors', async () => {
      const sentinel = build(
        driverThat(() => '<promise>ERROR</promise>\ntimed out'),
      );
      const crashed = build(
        driverThat((_config, options) => {
          options.onExit?.(2);

          return 'crashed';
        }),
      );
      const missing = build(
        driverThat(() => Promise.reject(new Error('ENOENT'))),
      );

      expect(await sentinel.review(input())).toMatchObject({ kind: 'error' });
      expect(await crashed.review(input())).toMatchObject({
        kind: 'error',
        message: expect.stringContaining('exited with code 2'),
      });
      expect(await missing.review(input())).toEqual({
        kind: 'error',
        message: 'ENOENT',
      });
    });

    it('clears a review file left behind by a failed pass', async () => {
      const runner = build(
        driverThat(async (_config, options) => {
          await writeFile(reviewPath(), GOOD_RESULT);
          options.onExit?.(1);

          return 'crashed';
        }),
      );

      await runner.review(input());

      await expect(readFile(reviewPath())).rejects.toThrow();
    });
  });
});
