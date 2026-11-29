import { describe, expect, test } from 'vitest';

import { FLOWS } from '../../episodes/flows.ts';
import type { ClipPlan } from '../take-plan.ts';
import {
  buildClipFfmpegArgs,
  buildStillJpegFfmpegArgs,
  hashTakeSpec,
  parseTakeSpec,
  planTake,
  resolveClipWindow,
  TAKE_FORMAT,
} from '../take-plan.ts';
import type { TakeClipSpec, TakeSpec } from '../take-types.ts';
import type { DemoFlow, ManifestStep } from '../types.ts';
import { dwell, navigate } from '../types.ts';

const FLOW: DemoFlow = {
  id: 'fixture',
  steps: [
    navigate('/dashboard', 'home'),
    dwell(100),
    navigate('/plans', 'plans'),
    dwell(100, 'plans'),
    navigate('/skills', 'skills'),
  ],
  title: 'Fixture',
};

const FLOWS_UNDER_TEST = { fixture: FLOW };

const clip = (overrides: Partial<TakeClipSpec>): TakeClipSpec => {
  return {
    flowId: 'fixture',
    fromBeat: 0,
    kind: 'clip',
    maxSeconds: 10,
    toBeat: 1,
    ...overrides,
  };
};

const errorKind = (spec: TakeSpec): string | undefined => {
  const planned = planTake(spec, FLOWS_UNDER_TEST);

  return planned.ok ? undefined : planned.error.kind;
};

describe('planTake', () => {
  describe('a flow still', () => {
    test('stops after the named beat of the real flow', () => {
      const planned = planTake(
        {
          capture: { beat: 1, flowId: 'fixture', kind: 'flow' },
          kind: 'screenshot',
        },
        FLOWS_UNDER_TEST,
      );

      expect(planned).toEqual({
        ok: true,
        value: { flow: FLOW, kind: 'still', stopAfterBeat: 'plans' },
      });
    });

    test('rejects a beat past the end of the flow', () => {
      expect(
        errorKind({
          capture: { beat: 3, flowId: 'fixture', kind: 'flow' },
          kind: 'screenshot',
        }),
      ).toBe('unknown-beat');
    });

    test('rejects an unknown flow', () => {
      expect(
        errorKind({
          capture: { beat: 0, flowId: 'nope', kind: 'flow' },
          kind: 'screenshot',
        }),
      ).toBe('unknown-flow');
    });

    test('resolves against the registered flows', () => {
      const planned = planTake(
        {
          capture: { beat: 0, flowId: '21-dashboard-tour', kind: 'flow' },
          kind: 'screenshot',
        },
        FLOWS,
      );

      expect(planned.ok && planned.value.kind === 'still').toBe(true);
    });
  });

  describe('a surface still', () => {
    test('becomes a one-step flow that navigates to the path', () => {
      const planned = planTake(
        {
          capture: { demoState: 'seeded', kind: 'surface', path: '/dashboard' },
          kind: 'screenshot',
        },
        {},
      );

      expect(planned.ok).toBe(true);

      if (planned.ok) {
        expect(planned.value.flow.steps).toEqual([
          { beat: 'surface', kind: 'navigate', path: '/dashboard' },
        ]);
        expect(
          planned.value.kind === 'still' && planned.value.stopAfterBeat,
        ).toBe('surface');
      }
    });

    test('rejects a demo state other than seeded', () => {
      expect(
        errorKind({
          capture: { demoState: 'busy', kind: 'surface', path: '/dashboard' },
          kind: 'screenshot',
        }),
      ).toBe('unsupported-demo-state');
    });

    test.each([
      'dashboard',
      '//evil.example/x',
      'https://evil.example',
      '/a b',
    ])('rejects the path %s', (path) => {
      expect(
        errorKind({
          capture: { demoState: 'seeded', kind: 'surface', path },
          kind: 'screenshot',
        }),
      ).toBe('bad-spec');
    });
  });

  describe('a clip', () => {
    test('stops after its last beat and keeps both beat names', () => {
      const planned = planTake(clip({}), FLOWS_UNDER_TEST);

      expect(planned).toEqual({
        ok: true,
        value: {
          flow: FLOW,
          fromBeat: 'home',
          kind: 'clip',
          maxSeconds: 10,
          stopAfterBeat: 'plans',
          toBeat: 'plans',
        },
      });
    });

    test('rejects a reversed range', () => {
      expect(errorKind(clip({ fromBeat: 2, toBeat: 1 }))).toBe('bad-spec');
    });

    test('rejects a beat past the end', () => {
      expect(errorKind(clip({ toBeat: 9 }))).toBe('unknown-beat');
    });

    test.each([4.9, 30.1, Number.NaN])(
      'rejects maxSeconds %s',
      (maxSeconds) => {
        expect(errorKind(clip({ maxSeconds }))).toBe('bad-spec');
      },
    );

    test.each([5, 30])('accepts maxSeconds %s', (maxSeconds) => {
      expect(errorKind(clip({ maxSeconds }))).toBeUndefined();
    });
  });
});

const step = (beat: string, tStart: number, tEnd: number): ManifestStep => {
  return { beat, kind: 'dwell', narrationCue: `x:${beat}`, tEnd, tStart };
};

const PLAN: ClipPlan = {
  flow: FLOW,
  fromBeat: 'plans',
  kind: 'clip',
  maxSeconds: 10,
  stopAfterBeat: 'skills',
  toBeat: 'skills',
};

describe('resolveClipWindow', () => {
  const steps = [
    step('home', 0, 3),
    step('plans', 3, 5),
    step('plans', 5, 9),
    step('skills', 9, 14),
  ];

  test('runs from the start of the first beat to the end of the last', () => {
    const resolved = resolveClipWindow(steps, PLAN);

    expect(resolved).toEqual({
      ok: true,
      value: { durationSeconds: 10, holdSeconds: 0, startSeconds: 3 },
    });
  });

  test('trims to maxSeconds from the start', () => {
    const resolved = resolveClipWindow(steps, { ...PLAN, maxSeconds: 6 });

    expect(resolved.ok && resolved.value.durationSeconds).toBe(6);
  });

  test('holds the last frame when the range is under the 5 second minimum', () => {
    const resolved = resolveClipWindow(steps, { ...PLAN, toBeat: 'plans' });

    expect(resolved).toEqual({
      ok: true,
      value: { durationSeconds: 6, holdSeconds: 0, startSeconds: 3 },
    });

    const short = resolveClipWindow([step('plans', 1, 3.5)], {
      ...PLAN,
      toBeat: 'plans',
    });

    expect(short).toEqual({
      ok: true,
      value: { durationSeconds: 2.5, holdSeconds: 2.5, startSeconds: 1 },
    });
  });

  test('fails when the recording lacks the beat', () => {
    const resolved = resolveClipWindow([step('home', 0, 1)], PLAN);

    expect(!resolved.ok && resolved.error.kind).toBe('record-failed');
  });
});

describe('buildClipFfmpegArgs', () => {
  const args = buildClipFfmpegArgs({
    concatPath: '/w/frames.concat',
    outputPath: '/w/clip.mp4',
    window: { durationSeconds: 8, holdSeconds: 0, startSeconds: 3 },
  });

  const after = (flag: string): string | undefined => {
    return args[args.indexOf(flag) + 1];
  };

  test('encodes 1280x720 H.264 High yuv420p at constant 30fps', () => {
    expect(after('-profile:v')).toBe('high');
    expect(after('-c:v')).toBe('libx264');
    expect(after('-pix_fmt')).toBe('yuv420p');
    expect(after('-fps_mode')).toBe('cfr');
    expect(after('-r')).toBe('30');
    expect(after('-vf')).toContain(
      `scale=${String(TAKE_FORMAT.viewport.width)}:${String(TAKE_FORMAT.viewport.height)}`,
    );
  });

  test('is silent, faststart and constant 6 Mbps, above the 5 Mbps floor', () => {
    expect(args).toContain('-an');
    expect(after('-movflags')).toBe('+faststart');
    expect(after('-minrate')).toBe('6M');
    expect(after('-maxrate')).toBe('6M');
    expect(after('-b:v')).toBe('6M');
  });

  test('cuts the window from the concat list', () => {
    expect(after('-ss')).toBe('3');
    expect(after('-t')).toBe('8');
    expect(args.at(-1)).toBe('/w/clip.mp4');
  });

  test('pads a short window by holding the last frame', () => {
    const padded = buildClipFfmpegArgs({
      concatPath: 'c',
      outputPath: 'o',
      window: { durationSeconds: 2.5, holdSeconds: 2.5, startSeconds: 1 },
    });

    expect(padded[padded.indexOf('-vf') + 1]).toContain(
      'tpad=stop_mode=clone:stop_duration=2.5',
    );
    expect(padded[padded.indexOf('-t') + 1]).toBe('5');
  });
});

describe('buildStillJpegFfmpegArgs', () => {
  test('re-encodes the png to a jpeg without metadata', () => {
    expect(buildStillJpegFfmpegArgs('in.png', 'out.jpg')).toEqual([
      '-i',
      'in.png',
      '-q:v',
      '2',
      '-map_metadata',
      '-1',
      'out.jpg',
    ]);
  });
});

const parseSpec = (value: unknown): TakeSpec => {
  const parsed = parseTakeSpec(value);

  if (!parsed.ok) {
    throw new Error(parsed.error.message);
  }

  return parsed.value;
};

describe('hashTakeSpec', () => {
  test('is independent of key order', () => {
    const a = hashTakeSpec(clip({}));
    // Built key by key in reverse order, since a literal here cannot be unsorted.
    const reversed = Object.fromEntries(Object.entries(clip({})).reverse());
    const b = hashTakeSpec(parseSpec(reversed));

    expect(a).toBe(b);
  });

  test('changes when the spec does', () => {
    expect(hashTakeSpec(clip({}))).not.toBe(hashTakeSpec(clip({ toBeat: 2 })));
  });
});

describe('parseTakeSpec', () => {
  test('reads a surface screenshot', () => {
    const spec = {
      capture: { demoState: 'seeded', kind: 'surface', path: '/dashboard' },
      kind: 'screenshot',
    };

    expect(parseTakeSpec(spec)).toEqual({ ok: true, value: spec });
  });

  test('reads a clip', () => {
    expect(parseTakeSpec(clip({}))).toEqual({ ok: true, value: clip({}) });
  });

  test.each([
    null,
    'x',
    { kind: 'poll' },
    { capture: { flowId: 'a', kind: 'flow' }, kind: 'screenshot' },
    { flowId: 'a', fromBeat: -1, kind: 'clip', maxSeconds: 5, toBeat: 1 },
  ])('rejects %j', (value) => {
    const parsed = parseTakeSpec(value);

    expect(!parsed.ok && parsed.error.kind).toBe('bad-spec');
  });
});
