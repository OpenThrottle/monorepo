import { createHash } from 'node:crypto';

import type {
  MediaAsset,
  OtClient,
  OtTask,
  OtTaskUpdate,
  Result,
} from '@openthrottle/openthrottle-social';
import { parseSocialPost } from '@openthrottle/openthrottle-social';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RenderStack, RunMediaRenderOptions } from '../runMediaRender.ts';
import { runMediaRender } from '../runMediaRender.ts';
import type {
  TakeAsset,
  TakeError,
  TakeMessageErrorKind,
} from '../take-types.ts';

// 15:00 UTC on 2026-11-30 is 07:00 in Los Angeles.
const NOW = new Date('2026-11-30T15:00:00.000Z');
const HASH = 'a'.repeat(64);
const LIVE_RUN_ENV = {
  OPENTHROTTLE_POSTGRES_URL: `postgresql://u:p@localhost:6010/openthrottle_demo`,
};
const BYTES = new Uint8Array(new TextEncoder().encode('png-bytes'));
const BYTES_SHA = createHash('sha256').update(BYTES).digest('hex');

const SCREENSHOT = {
  alt: 'The usage page',
  capture: { demoState: 'seeded', kind: 'surface', path: '/usage' },
  kind: 'screenshot',
  tweetIndex: 0,
};

const makeAsset = (overrides: Partial<MediaAsset> = {}): MediaAsset => {
  return {
    durationSeconds: undefined,
    height: 1440,
    path: `~/.openthrottle/social-media/${HASH}.png`,
    renderedAt: '2026-11-29T00:00:00.000Z',
    scan: { errors: 0, ok: true, warnings: 0 },
    sha256: BYTES_SHA,
    specHash: HASH,
    width: 2560,
    ...overrides,
  };
};

const makeTask = (
  id: string,
  status: string,
  payload: Record<string, unknown>,
  sortOrder = 1000,
): OtTask => {
  return {
    completedAt: undefined,
    id,
    requirementsJson: JSON.stringify([
      {
        firstReply: undefined,
        kind: 'single',
        media: SCREENSHOT,
        postOn: '2026-12-02',
        postedTweetIds: [],
        text: 'hello',
        ...payload,
      },
    ]),
    sortOrder,
    status,
    summary: undefined,
    title: `Tweet ${id}`,
    updatedAt: undefined,
  };
};

const createFakeOt = (initial: readonly OtTask[]) => {
  const tasks = new Map(initial.map((task) => [task.id, task]));
  const updates: OtTaskUpdate[] = [];
  const outputs: {
    readonly content: string;
    readonly taskId: string | undefined;
  }[] = [];
  const client: OtClient = {
    appendOutput: async ({ content, taskId }) => {
      outputs.push({ content, taskId });

      return { ok: true, value: undefined };
    },
    listTasks: async () => {
      return { ok: true, value: [...tasks.values()] };
    },
    updateTask: async (update) => {
      updates.push(update);
      const current = tasks.get(update.id);

      if (current === undefined) {
        return { error: 'not found', ok: false };
      }

      const next: OtTask = {
        ...current,
        requirementsJson: update.requirements ?? current.requirementsJson,
        status: update.status ?? current.status,
      };

      tasks.set(update.id, next);

      return { ok: true, value: next };
    },
  };

  return { client, outputs, task: (id: string) => tasks.get(id), updates };
};

const takeAsset = (overrides: Partial<TakeAsset> = {}): TakeAsset => {
  return {
    durationSeconds: undefined,
    height: 1440,
    path: `/home/u/.openthrottle/social-media/${HASH}.png`,
    scan: { errors: [], ok: true, warnings: [] },
    sha256: BYTES_SHA,
    specHash: 'take-hash',
    width: 2560,
    ...overrides,
  };
};

const takeError = (kind: TakeMessageErrorKind, message: string): TakeError => {
  return { kind, message };
};

const setup = (
  tasks: readonly OtTask[],
  overrides: Partial<RunMediaRenderOptions> = {},
) => {
  const ot = createFakeOt(tasks);
  const lines: string[] = [];
  const stop = vi.fn(async () => undefined);
  const startStack = vi.fn(async (): Promise<Result<RenderStack, string>> => {
    return {
      ok: true,
      value: {
        baseUrl: 'http://localhost:7180',
        liveRunEnv: LIVE_RUN_ENV,
        stop,
      },
    };
  });
  const capture = vi.fn<RunMediaRenderOptions['capture']>(async () => {
    return { ok: true, value: takeAsset() };
  });
  const readFile = vi.fn<RunMediaRenderOptions['readFile']>(async () => {
    return { ok: true, value: new Uint8Array(BYTES) };
  });
  const options: RunMediaRenderOptions = {
    capture,
    computeSpecHash: async () => ({ ok: true, value: HASH }),
    days: 14,
    displayDir: '~/.openthrottle/social-media',
    dryRun: false,
    now: () => NOW,
    ot: ot.client,
    outDir: '/home/u/.openthrottle/social-media',
    planId: 'plan-1',
    readFile,
    redact: (text) => text,
    say: (line) => {
      lines.push(line);
    },
    startStack,
    ...overrides,
  };

  return { capture, lines, options, ot, readFile, startStack, stop };
};

const mediaAssetOf = (ot: ReturnType<typeof createFakeOt>, id: string) => {
  const task = ot.task(id);
  const parsed = parseSocialPost(task?.requirementsJson ?? '');

  return parsed.ok ? parsed.value.mediaAsset : undefined;
};

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('runMediaRender: current assets', () => {
  it('skips a current asset without starting the stack or capturing', async () => {
    const { capture, lines, ot, options, startStack } = setup([
      makeTask('t1', 'PENDING', { mediaAsset: makeAsset() }),
    ]);
    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(0);
    expect(startStack).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    expect(ot.updates).toEqual([]);
    expect(lines.join('\n')).toContain('skipped-current');
  });
});

describe('runMediaRender: rendering', () => {
  it('renders a missing asset, writes mediaAsset and leaves the status alone', async () => {
    const { capture, lines, ot, options, stop } = setup([
      makeTask('t1', 'BACKLOG', {}),
    ]);
    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(0);
    expect(capture).toHaveBeenCalledWith(
      {
        capture: { demoState: 'seeded', kind: 'surface', path: '/usage' },
        kind: 'screenshot',
      },
      {
        baseUrl: 'http://localhost:7180',
        fileStem: HASH,
        liveRunEnv: LIVE_RUN_ENV,
        outDir: '/home/u/.openthrottle/social-media',
      },
    );
    expect(ot.updates).toHaveLength(1);
    expect(ot.updates[0]?.status).toBeUndefined();
    expect(ot.task('t1')?.status).toBe('BACKLOG');
    expect(mediaAssetOf(ot, 't1')).toEqual({
      durationSeconds: undefined,
      height: 1440,
      path: `~/.openthrottle/social-media/${HASH}.png`,
      renderedAt: NOW.toISOString(),
      scan: { errors: 0, ok: true, warnings: 0 },
      sha256: BYTES_SHA,
      specHash: HASH,
      width: 2560,
    });
    expect(ot.outputs).toEqual([]);
    expect(stop).toHaveBeenCalledOnce();
    expect(lines.join('\n')).toContain('rendered');
  });

  it('re-renders a stale asset and, on a PENDING task, says to review it', async () => {
    const { ot, options } = setup([
      makeTask('t1', 'PENDING', {
        mediaAsset: makeAsset({ specHash: 'b'.repeat(64) }),
      }),
    ]);
    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(0);
    expect(mediaAssetOf(ot, 't1')?.specHash).toBe(HASH);
    expect(ot.task('t1')?.status).toBe('PENDING');
    expect(ot.outputs).toHaveLength(1);
    expect(ot.outputs[0]?.taskId).toBe('t1');
    expect(ot.outputs[0]?.content).toContain('re-rendered');
    expect(ot.outputs[0]?.content).toContain('review before it posts');
  });

  it('re-renders when the file is missing or its sha256 differs', async () => {
    const missing = setup([
      makeTask('t1', 'BACKLOG', { mediaAsset: makeAsset() }),
    ]);

    missing.readFile.mockResolvedValue({ error: 'ENOENT', ok: false });
    await runMediaRender(missing.options);
    expect(missing.capture).toHaveBeenCalledOnce();

    const changed = setup([
      makeTask('t1', 'BACKLOG', {
        mediaAsset: makeAsset({ sha256: 'f'.repeat(64) }),
      }),
    ]);

    await runMediaRender(changed.options);
    expect(changed.capture).toHaveBeenCalledOnce();
    // A BACKLOG task is not yet approved: no review note.
    expect(changed.ot.outputs).toEqual([]);
  });

  it('records a clip with its duration', async () => {
    const { capture, ot, options } = setup([
      makeTask('t1', 'BACKLOG', {
        media: {
          alt: 'a clip',
          flowId: '21-dashboard-tour',
          fromBeat: 1,
          kind: 'clip',
          maxSeconds: 10,
          toBeat: 2,
          tweetIndex: 0,
        },
      }),
    ]);

    capture.mockResolvedValue({
      ok: true,
      value: takeAsset({
        durationSeconds: 8.5,
        height: 720,
        path: `/home/u/.openthrottle/social-media/${HASH}.mp4`,
        width: 1280,
      }),
    });
    await runMediaRender(options);

    const asset = mediaAssetOf(ot, 't1');

    expect(asset?.path).toBe(`~/.openthrottle/social-media/${HASH}.mp4`);
    expect(asset?.durationSeconds).toBe(8.5);
  });
});

describe('runMediaRender: failures', () => {
  it('writes a note and no mediaAsset when the render fails, and exits 1', async () => {
    const { capture, lines, ot, options, stop } = setup([
      makeTask('t1', 'PENDING', {}),
    ]);

    capture.mockResolvedValue({
      error: takeError(
        'record-failed',
        'the flow ended without reaching the beat',
      ),
      ok: false,
    });

    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(1);
    expect(ot.updates).toEqual([]);
    expect(mediaAssetOf(ot, 't1')).toBeUndefined();
    expect(ot.outputs).toHaveLength(1);
    expect(ot.outputs[0]?.content).toContain('record-failed');
    expect(lines.join('\n')).toContain('failed(record-failed');
    expect(stop).toHaveBeenCalledOnce();
  });

  it('treats a leak-scan failure the same way', async () => {
    const { capture, ot, options } = setup([makeTask('t1', 'BACKLOG', {})]);

    capture.mockResolvedValue({
      error: {
        kind: 'leak-scan-failed',
        message: 'leak scan found 1 error(s)',
        scan: { errors: [], ok: false, warnings: [] },
      },
      ok: false,
    });

    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(1);
    expect(mediaAssetOf(ot, 't1')).toBeUndefined();
    expect(ot.outputs[0]?.content).toContain('leak-scan-failed');
  });

  it('refuses an asset whose own scan is not ok', async () => {
    const { capture, ot, options } = setup([makeTask('t1', 'BACKLOG', {})]);

    capture.mockResolvedValue({
      ok: true,
      value: takeAsset({ scan: { errors: [], ok: false, warnings: [] } }),
    });

    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(1);
    expect(ot.updates).toEqual([]);
    expect(ot.outputs).toHaveLength(1);
  });

  it('keeps going after one failure and renders the next task', async () => {
    const { capture, ot, options } = setup([
      makeTask('t1', 'BACKLOG', {}, 1000),
      makeTask('t2', 'BACKLOG', {}, 2000),
    ]);

    capture.mockResolvedValueOnce({
      error: takeError('record-failed', 'boom'),
      ok: false,
    });

    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(1);
    expect(capture).toHaveBeenCalledTimes(2);
    expect(mediaAssetOf(ot, 't1')).toBeUndefined();
    expect(mediaAssetOf(ot, 't2')).toBeDefined();
  });

  it('exits 1 with a legible line when the stack will not start', async () => {
    const { capture, lines, options, startStack } = setup([
      makeTask('t1', 'BACKLOG', {}),
    ]);

    startStack.mockResolvedValue({
      error: 'reseed-failed: Postgres is down',
      ok: false,
    });

    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(1);
    expect(capture).not.toHaveBeenCalled();
    expect(lines.join('\n')).toContain(
      'could not start the demo stack: reseed-failed: Postgres is down',
    );
  });

  it('exits 1 when the plan cannot be listed', async () => {
    const { lines, options } = setup([]);
    const result = await runMediaRender({
      ...options,
      ot: {
        ...options.ot,
        listTasks: async () => ({
          error: 'OpenThrottle unreachable',
          ok: false,
        }),
      },
    });

    expect(result.exitCode).toBe(1);
    expect(lines.join('\n')).toContain('OpenThrottle unreachable');
  });
});

describe('runMediaRender: which tasks count', () => {
  it('skips out-of-window tasks and ignores COMPLETED and IN_PROGRESS ones', async () => {
    const { capture, lines, options, startStack } = setup([
      makeTask('past', 'PENDING', { postOn: '2026-11-29' }),
      makeTask('far', 'BACKLOG', { postOn: '2026-12-15' }),
      makeTask('done', 'COMPLETED', {}),
      makeTask('live', 'IN_PROGRESS', {}),
    ]);
    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(0);
    expect(startStack).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    expect(lines).toEqual([]);
  });

  it('includes today and the last day of the window', async () => {
    const { capture, options } = setup([
      makeTask('today', 'BACKLOG', { postOn: '2026-11-30' }, 1000),
      makeTask('edge', 'BACKLOG', { postOn: '2026-12-14' }, 2000),
    ]);

    await runMediaRender(options);
    expect(capture).toHaveBeenCalledTimes(2);
  });

  it('reports a manual spec and renders nothing for it', async () => {
    const { capture, lines, options, startStack } = setup([
      makeTask('t1', 'PENDING', {
        media: { kind: 'manual', note: 'screen recording by hand' },
      }),
    ]);
    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(0);
    expect(startStack).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    expect(lines.join('\n')).toContain('manual');
    expect(lines.join('\n')).toContain('screen recording by hand');
  });

  it('ignores a task with no media', async () => {
    const { lines, options } = setup([
      makeTask('t1', 'PENDING', { media: undefined }),
    ]);

    await runMediaRender(options);
    expect(lines).toEqual([]);
  });
});

describe('runMediaRender: dry run', () => {
  it('says what it would render and touches nothing', async () => {
    const { capture, lines, ot, options, startStack } = setup(
      [
        makeTask('t1', 'PENDING', {}),
        makeTask('t2', 'BACKLOG', {
          mediaAsset: makeAsset({ specHash: 'b'.repeat(64) }),
        }),
      ],
      { dryRun: true },
    );
    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(0);
    expect(startStack).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    expect(ot.updates).toEqual([]);
    expect(ot.outputs).toEqual([]);
    expect(lines.filter((line) => line.includes('would render'))).toHaveLength(
      2,
    );
  });
});

describe('runMediaRender: spec hash failure', () => {
  it('fails the task with a note when the hash cannot be computed', async () => {
    const { capture, ot, options } = setup([makeTask('t1', 'BACKLOG', {})], {
      computeSpecHash: async () => ({ error: 'not a git checkout', ok: false }),
    });
    const result = await runMediaRender(options);

    expect(result.exitCode).toBe(1);
    expect(capture).not.toHaveBeenCalled();
    expect(ot.outputs).toHaveLength(1);
  });
});
