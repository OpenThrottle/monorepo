/**
 * @description Spec to capture plan: the pure half of take capture. Which flow
 * runs, which beat it stops after, what the output is and what ffmpeg is told.
 * Nothing here touches a browser, the disk or the clock, so all of it is unit
 * tested; `captureTake.ts` is the half that records.
 */

import { createHash } from 'node:crypto';

import {
  CLIP_MAX_SECONDS,
  CLIP_MIN_SECONDS,
  getMediaSpecHashInput,
  MEDIA_VIEWPORT_HEIGHT,
  MEDIA_VIEWPORT_WIDTH,
  parseCaptureSpec,
} from '@openthrottle/openthrottle-social';

import { flowBeats } from '../episodes/flows.ts';
import type {
  TakeClipSpec,
  TakeMessageErrorKind,
  TakeResult,
  TakeSpec,
  TakeStillCapture,
} from './take-types.ts';
import type { DemoFlow, ManifestStep } from './types.ts';
import { navigate } from './types.ts';

/**
 * @description The fixed delivery format: landscape 16:9 only. Stills are PNG at
 * 2x (2560x1440) and fall back to JPEG over `stillMaxBytes`; clips are 1280x720,
 * constant 30fps H.264 High, silent, and 5 to 30 seconds.
 */
export const TAKE_FORMAT = {
  clip: {
    bitrate: '6M',
    bufferSize: '12M',
    fps: 30,
    maxSeconds: CLIP_MAX_SECONDS,
    minSeconds: CLIP_MIN_SECONDS,
  },
  deviceScaleFactor: 2,
  stillMaxBytes: 5 * 1024 * 1024,
  viewport: { height: MEDIA_VIEWPORT_HEIGHT, width: MEDIA_VIEWPORT_WIDTH },
} as const;

/** @description The only demo state v2 knows: the fresh demo seed. */
export const SEEDED_DEMO_STATE = 'seeded';

/** @description The beat a surface take's synthetic flow records under. */
export const SURFACE_BEAT = 'surface';

/**
 * @description What to record for a still. `flow` is the real flow for a flow
 * still and a one-step synthetic flow for a surface; either way the recorder
 * stops after `stopAfterBeat` and the still is taken there.
 */
export interface StillPlan {
  readonly flow: DemoFlow;
  readonly kind: 'still';
  readonly stopAfterBeat: string;
}

/** @description What to record for a clip, up to the end of `toBeat`. */
export interface ClipPlan {
  readonly flow: DemoFlow;
  readonly fromBeat: string;
  readonly kind: 'clip';
  readonly maxSeconds: number;
  readonly stopAfterBeat: string;
  readonly toBeat: string;
}

export type TakePlan = ClipPlan | StillPlan;

/** @description The slice of the recorded frames a clip is cut from. */
export interface ClipWindow {
  readonly durationSeconds: number;
  /** Seconds the last frame is held to reach the 5 second minimum. */
  readonly holdSeconds: number;
  readonly startSeconds: number;
}

const fail = <TValue>(
  kind: TakeMessageErrorKind,
  message: string,
): TakeResult<TValue> => {
  return { error: { kind, message }, ok: false };
};

const succeed = <TValue>(value: TValue): TakeResult<TValue> => {
  return { ok: true, value };
};

const toMillis = (seconds: number): number => {
  return Math.round(seconds * 1_000) / 1_000;
};

/**
 * @description A route path a surface take may open: absolute, same-origin
 * (never `//host`), and free of whitespace and backslashes, so a spec cannot
 * point the signed-in browser at another host.
 */
const isSafePath = (path: string): boolean => {
  return /^\/(?!\/)[^\s\\]*$/.test(path);
};

const planStill = (
  capture: TakeStillCapture,
  flows: Readonly<Record<string, DemoFlow>>,
): TakeResult<TakePlan> => {
  if (capture.kind === 'surface') {
    if (capture.demoState !== SEEDED_DEMO_STATE) {
      return fail(
        'unsupported-demo-state',
        `demoState '${capture.demoState}' is not supported; v2 renders '${SEEDED_DEMO_STATE}' only`,
      );
    }

    if (!isSafePath(capture.path)) {
      return fail(
        'bad-spec',
        `surface path '${capture.path}' must start with a single '/' and contain no whitespace`,
      );
    }

    return succeed({
      flow: {
        id: `surface:${capture.path}`,
        steps: [navigate(capture.path, SURFACE_BEAT)],
        title: `Surface ${capture.path}`,
      },
      kind: 'still',
      stopAfterBeat: SURFACE_BEAT,
    });
  }

  const flow = flows[capture.flowId];

  if (flow === undefined) {
    return fail('unknown-flow', `no flow '${capture.flowId}'`);
  }

  const beat = flowBeats(flow)[capture.beat];

  if (beat === undefined) {
    return fail(
      'unknown-beat',
      `flow '${capture.flowId}' has no beat ${String(capture.beat)} (it has ${String(flowBeats(flow).length)})`,
    );
  }

  return succeed({ flow, kind: 'still', stopAfterBeat: beat });
};

const planClip = (
  spec: TakeClipSpec,
  flows: Readonly<Record<string, DemoFlow>>,
): TakeResult<TakePlan> => {
  const { clip } = TAKE_FORMAT;

  if (
    !Number.isFinite(spec.maxSeconds) ||
    spec.maxSeconds < clip.minSeconds ||
    spec.maxSeconds > clip.maxSeconds
  ) {
    return fail(
      'bad-spec',
      `maxSeconds ${String(spec.maxSeconds)} must be between ${String(clip.minSeconds)} and ${String(clip.maxSeconds)}`,
    );
  }

  const flow = flows[spec.flowId];

  if (flow === undefined) {
    return fail('unknown-flow', `no flow '${spec.flowId}'`);
  }

  const beats = flowBeats(flow);
  const fromBeat = beats[spec.fromBeat];
  const toBeat = beats[spec.toBeat];

  if (fromBeat === undefined || toBeat === undefined) {
    return fail(
      'unknown-beat',
      `flow '${spec.flowId}' has ${String(beats.length)} beat(s); got fromBeat ${String(spec.fromBeat)}, toBeat ${String(spec.toBeat)}`,
    );
  }

  if (spec.toBeat < spec.fromBeat) {
    return fail('bad-spec', 'toBeat must not be before fromBeat');
  }

  return succeed({
    flow,
    fromBeat,
    kind: 'clip',
    maxSeconds: spec.maxSeconds,
    stopAfterBeat: toBeat,
    toBeat,
  });
};

/**
 * @description Map a spec to what must be recorded for it, or say why it cannot
 * be.
 * @public
 */
export const planTake = (
  spec: TakeSpec,
  flows: Readonly<Record<string, DemoFlow>>,
): TakeResult<TakePlan> => {
  return spec.kind === 'screenshot'
    ? planStill(spec.capture, flows)
    : planClip(spec, flows);
};

/**
 * @description Where a clip sits in the recording, from the step-timing
 * manifest: the start of the first step of `fromBeat` to the end of the last
 * step of `toBeat`, trimmed to `maxSeconds`. A range shorter than the 5 second
 * minimum is held on its last frame rather than refused.
 */
export const resolveClipWindow = (
  steps: readonly ManifestStep[],
  plan: ClipPlan,
): TakeResult<ClipWindow> => {
  const first = steps.find((step) => step.beat === plan.fromBeat);
  const last = steps.findLast((step) => step.beat === plan.toBeat);

  if (first === undefined || last === undefined) {
    return fail(
      'record-failed',
      `the recording has no steps for beat '${first === undefined ? plan.fromBeat : plan.toBeat}'`,
    );
  }

  const range = last.tEnd - first.tStart;
  const durationSeconds = toMillis(Math.min(range, plan.maxSeconds));

  return succeed({
    durationSeconds,
    holdSeconds: toMillis(
      Math.max(TAKE_FORMAT.clip.minSeconds - durationSeconds, 0),
    ),
    startSeconds: toMillis(first.tStart),
  });
};

export interface ClipEncodeRequest {
  readonly concatPath: string;
  readonly outputPath: string;
  readonly window: ClipWindow;
}

/**
 * @description The ffmpeg arguments that cut a clip from a recording's concat
 * list: 1280x720, constant 30fps, H.264 High, yuv420p, no audio, 6 Mbps
 * constant bitrate (the floor is 5), faststart. `bitexact` and dropped metadata keep the bytes a function of
 * the frames alone.
 */
export const buildClipFfmpegArgs = (request: ClipEncodeRequest): string[] => {
  const { concatPath, outputPath, window } = request;
  const { clip, viewport } = TAKE_FORMAT;
  const filters = [
    `fps=${String(clip.fps)}`,
    `scale=${String(viewport.width)}:${String(viewport.height)}:flags=lanczos`,
    ...(window.holdSeconds > 0
      ? [`tpad=stop_mode=clone:stop_duration=${String(window.holdSeconds)}`]
      : []),
    'format=yuv420p',
  ];

  return [
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatPath,
    '-ss',
    String(window.startSeconds),
    '-t',
    String(toMillis(window.durationSeconds + window.holdSeconds)),
    '-vf',
    filters.join(','),
    '-an',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(clip.fps),
    '-fps_mode',
    'cfr',
    '-b:v',
    clip.bitrate,
    '-minrate',
    clip.bitrate,
    '-maxrate',
    clip.bitrate,
    '-bufsize',
    clip.bufferSize,
    // Constant bitrate: a mostly static UI encodes far under 1 Mbps in VBR, and
    // minrate alone does not pad it. nal-hrd=cbr stuffs filler up to the rate.
    '-x264-params',
    'nal-hrd=cbr:force-cfr=1',
    '-movflags',
    '+faststart',
    '-fflags',
    '+bitexact',
    '-flags:v',
    '+bitexact',
    '-map_metadata',
    '-1',
    outputPath,
  ];
};

/**
 * @description The ffmpeg arguments that re-encode an oversized PNG still as
 * JPEG, at the same dimensions.
 */
export const buildStillJpegFfmpegArgs = (
  inputPath: string,
  outputPath: string,
): string[] => {
  return ['-i', inputPath, '-q:v', '2', '-map_metadata', '-1', outputPath];
};

/**
 * @description A stable hash of a spec: its canonical JSON (social's, keys sorted,
 * `undefined` dropped) so equal specs hash equal. Names the output file, and so keys a cache.
 * @public
 */
export const hashTakeSpec = (spec: TakeSpec): string => {
  return createHash('sha256').update(getMediaSpecHashInput(spec)).digest('hex');
};

/**
 * @description Parse an untrusted value (the CLI's `--spec` JSON) into a `TakeSpec` with social's
 * capture rules. Shape only: whether the flow and beats exist is `planTake`'s job.
 * @public
 */
export const parseTakeSpec = (value: unknown): TakeResult<TakeSpec> => {
  const parsed = parseCaptureSpec(value);

  if (parsed.ok) {
    return succeed(parsed.value);
  }

  return fail('bad-spec', `${parsed.error.path}: ${parsed.error.message}`);
};
