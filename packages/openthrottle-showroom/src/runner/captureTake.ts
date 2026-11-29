/**
 * @description Capture one take: a still or a short clip, cut from the same
 * flows, demo seed and production-build recording the episodes use. The leak scan
 * gates the output — a take that fails it writes nothing.
 *
 * The recording is `recordFlow`, the one Playwright stack. Stills are a
 * Playwright screenshot at the end of the beat (the page renders at 2x, so the
 * PNG is 2560x1440); clips are cut from the screencast's frames by the
 * step-timing manifest's beat boundaries.
 */

import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import { ffmpeg } from '../assemble/master.ts';
import { flowBeats, FLOWS } from '../episodes/flows.ts';
import type { TakeScan, TakeScanSource } from '../scan/scanTake.ts';
import { scanTake } from '../scan/scanTake.ts';
import { isDemoDataDirty } from './dirty.ts';
import { loadFormat } from './format.ts';
import {
  startLiveRunHeartbeat,
  stopLiveRunHeartbeat,
} from './live-run-heartbeat.ts';
import type { RecordFlowResult } from './recordFlow.ts';
import { beatDumpFileName, recordFlow } from './recordFlow.ts';
import type { ClipPlan, ClipWindow, StillPlan } from './take-plan.ts';
import {
  buildClipFfmpegArgs,
  buildStillJpegFfmpegArgs,
  hashTakeSpec,
  planTake,
  resolveClipWindow,
  TAKE_FORMAT,
} from './take-plan.ts';
import type { TakeAsset, TakeResult, TakeSpec } from './take-types.ts';

/**
 * @public
 */
export interface CaptureTakeOptions {
  /** The demo app, a production build against the demo database. */
  readonly baseUrl: string;
  /** Output file stem. `undefined` names the file by the spec hash. */
  readonly fileStem: string | undefined;
  /** The env of a `liveRun` flow's heartbeat; `undefined` inherits this process's. */
  readonly liveRunEnv: Readonly<Record<string, string>> | undefined;
  readonly outDir: string;
}

const fail = <TValue>(
  kind: 'encode-failed' | 'record-failed',
  message: string,
): TakeResult<TValue> => {
  return { error: { kind, message }, ok: false };
};

const failScan = <TValue>(scan: TakeScan): TakeResult<TValue> => {
  const names = scan.errors.map((finding) => finding.rule).join(', ');

  return {
    error: {
      kind: 'leak-scan-failed',
      message: `leak scan found ${String(scan.errors.length)} error(s) (${names}); no asset written`,
      scan,
    },
    ok: false,
  };
};

const sha256Of = (path: string): string => {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
};

/**
 * @description The text dumps that went with the beats a clip shows: each beat's
 * `<beat>` and `<beat>-end` dump, from `fromBeat` to `toBeat`. A beat the flow
 * only passed through to reach the clip is not on screen in it.
 */
const readClipDumps = (
  textDir: string,
  plan: ClipPlan,
): readonly TakeScanSource[] => {
  const beats = flowBeats(plan.flow);
  const inRange = beats.slice(
    beats.indexOf(plan.fromBeat),
    beats.indexOf(plan.toBeat) + 1,
  );
  const sources: TakeScanSource[] = [];

  for (const beat of inRange) {
    for (const label of [beat, `${beat}-end`]) {
      const file = join(textDir, beatDumpFileName(label));

      if (existsSync(file)) {
        sources.push({ name: label, text: readFileSync(file, 'utf8') });
      }
    }
  }

  return sources;
};

/** @description The recording options every take shares, so a take sees what an episode sees. */
const recordingOptions = (
  options: CaptureTakeOptions,
  workDir: string,
): Omit<Parameters<typeof recordFlow>[1], 'captureFrames' | 'onBeatEnd'> => {
  return {
    baseUrl: options.baseUrl,
    captureSize: TAKE_FORMAT.viewport,
    colorScheme: loadFormat().recording.colorScheme,
    deviceScaleFactor: TAKE_FORMAT.deviceScaleFactor,
    fps: TAKE_FORMAT.clip.fps,
    headed: false,
    outputDir: workDir,
    sampleRegions: false,
    stopAfterBeat: undefined,
    viewport: TAKE_FORMAT.viewport,
  };
};

interface StillShot {
  readonly png: Buffer;
  readonly text: string;
}

const recordStill = async (
  plan: StillPlan,
  options: CaptureTakeOptions,
  workDir: string,
): Promise<StillShot | undefined> => {
  let shot: StillShot | undefined;

  await recordFlow(plan.flow, {
    ...recordingOptions(options, workDir),
    captureFrames: false,
    onBeatEnd: async (beat, page) => {
      if (beat !== plan.stopAfterBeat) {
        return;
      }

      await page.waitForLoadState('networkidle');
      shot = {
        png: await page.screenshot({
          animations: 'disabled',
          caret: 'hide',
          type: 'png',
        }),
        text: await page.locator('body').innerText(),
      };
    },
    stopAfterBeat: plan.stopAfterBeat,
  });

  return shot;
};

const recordClip = async (
  plan: ClipPlan,
  options: CaptureTakeOptions,
  workDir: string,
): Promise<RecordFlowResult> => {
  return recordFlow(plan.flow, {
    ...recordingOptions(options, workDir),
    captureFrames: true,
    onBeatEnd: undefined,
    stopAfterBeat: plan.stopAfterBeat,
  });
};

const toAsset = (
  path: string,
  scan: TakeScan,
  specHash: string,
  size: { readonly height: number; readonly width: number },
  durationSeconds: number | undefined,
): TakeAsset => {
  return {
    durationSeconds,
    height: size.height,
    path,
    scan,
    sha256: sha256Of(path),
    specHash,
    width: size.width,
  };
};

const finishStill = async (
  shot: StillShot | undefined,
  stem: string,
  specHash: string,
  options: CaptureTakeOptions,
  workDir: string,
): Promise<TakeResult<TakeAsset>> => {
  if (shot === undefined) {
    return fail('record-failed', 'the flow ended without reaching the beat');
  }

  const scan = scanTake([{ name: 'still', text: shot.text }]);

  if (!scan.ok) {
    return failScan(scan);
  }

  const size = {
    height: TAKE_FORMAT.viewport.height * TAKE_FORMAT.deviceScaleFactor,
    width: TAKE_FORMAT.viewport.width * TAKE_FORMAT.deviceScaleFactor,
  };
  const pngPath = join(options.outDir, `${stem}.png`);

  if (shot.png.length <= TAKE_FORMAT.stillMaxBytes) {
    writeFileSync(pngPath, shot.png);

    return {
      ok: true,
      value: toAsset(pngPath, scan, specHash, size, undefined),
    };
  }

  // Over X's 5 MB image limit: re-encode as JPEG and keep only that.
  const staged = join(workDir, 'still.png');
  const jpegPath = join(options.outDir, `${stem}.jpg`);
  writeFileSync(staged, shot.png);
  await ffmpeg(buildStillJpegFfmpegArgs(staged, join(workDir, 'still.jpg')));
  renameSync(join(workDir, 'still.jpg'), jpegPath);

  return {
    ok: true,
    value: toAsset(jpegPath, scan, specHash, size, undefined),
  };
};

const finishClip = async (
  plan: ClipPlan,
  recorded: RecordFlowResult,
  stem: string,
  specHash: string,
  options: CaptureTakeOptions,
  workDir: string,
): Promise<TakeResult<TakeAsset>> => {
  const scan = scanTake(readClipDumps(recorded.textDir, plan));

  if (!scan.ok) {
    return failScan(scan);
  }

  const resolved = resolveClipWindow(recorded.manifest.steps, plan);

  if (!resolved.ok) {
    return resolved;
  }

  const window: ClipWindow = resolved.value;
  const staged = join(workDir, 'clip.mp4');

  await ffmpeg(
    buildClipFfmpegArgs({
      concatPath: join(workDir, 'frames.concat'),
      outputPath: staged,
      window,
    }),
  );

  const mp4Path = join(options.outDir, `${stem}.mp4`);
  renameSync(staged, mp4Path);

  return {
    ok: true,
    value: toAsset(
      mp4Path,
      scan,
      specHash,
      TAKE_FORMAT.viewport,
      window.durationSeconds + window.holdSeconds,
    ),
  };
};

/**
 * @description Capture a still or a clip for a spec into `outDir`.
 *
 * Returns a failure rather than throwing, and a failure writes no asset: a take
 * the leak scan rejects leaves `outDir` as it found it. Warnings ride along on
 * the asset's `scan`.
 * @public
 */
export const captureTake = async (
  spec: TakeSpec,
  options: CaptureTakeOptions,
): Promise<TakeResult<TakeAsset>> => {
  const planned = planTake(spec, FLOWS);

  if (!planned.ok) {
    return planned;
  }

  const plan = planned.value;
  const specHash = hashTakeSpec(spec);
  const stem = options.fileStem ?? specHash;
  const workDir = join(options.outDir, '.work', stem);

  if (plan.flow.mutates === true) {
    const verdict = isDemoDataDirty(plan.flow.id);

    if (verdict.dirty) {
      return {
        error: {
          kind: 'dirty-demo-data',
          message: `refusing to record: ${verdict.reason}`,
        },
        ok: false,
      };
    }
  }

  rmSync(workDir, { force: true, recursive: true });
  mkdirSync(workDir, { recursive: true });
  mkdirSync(options.outDir, { recursive: true });

  let heartbeat: Awaited<ReturnType<typeof startLiveRunHeartbeat>> = null;
  let phase: 'encode-failed' | 'record-failed' = 'record-failed';

  try {
    heartbeat = await startLiveRunHeartbeat(plan.flow, options.liveRunEnv);

    if (plan.kind === 'still') {
      const shot = await recordStill(plan, options, workDir);
      phase = 'encode-failed';

      return await finishStill(shot, stem, specHash, options, workDir);
    }

    const recorded = await recordClip(plan, options, workDir);
    phase = 'encode-failed';

    return await finishClip(plan, recorded, stem, specHash, options, workDir);
  } catch (error) {
    return fail(phase, toErrorMessage(error));
  } finally {
    await stopLiveRunHeartbeat(heartbeat).catch(() => undefined);
    rmSync(workDir, { force: true, recursive: true });

    // Only when nothing else is staged; never a recursive delete of `.work`.
    try {
      rmdirSync(join(options.outDir, '.work'));
    } catch {
      // Another take's work directory is in there.
    }
  }
};
