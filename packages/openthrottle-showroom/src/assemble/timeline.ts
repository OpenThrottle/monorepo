/**
 * @description Align narration to picture, and compute the 9:16 crop path.
 *
 * The rule from the format spec: where a beat's narration runs longer than its
 * on-screen action, **extend the dwell on the last frame of that beat** rather than
 * speeding the picture up. Sped-up picture is the loudest "this was automated" tell
 * there is, and it makes UI unreadable exactly when the narration is explaining it.
 */

import type { NarrationTimings } from '../narrate/types.ts';
import type { SafeArea } from '../runner/format.ts';
import type { RecordingManifest } from '../runner/types.ts';

export interface BeatPlan {
  readonly audioSeconds: number;
  readonly beat: string;
  /** Extra seconds held on the beat's last frame so narration fits. */
  readonly extendSeconds: number;
  readonly narrationStart: number;
  readonly videoEnd: number;
  readonly videoSeconds: number;
  readonly videoStart: number;
}

export interface CropKeyframe {
  readonly atSeconds: number;
  readonly x: number;
  readonly y: number;
}

/** @description Beats in recording order, with their video span taken from the step manifest. */
const beatSpans = (manifest: RecordingManifest): readonly BeatPlan[] => {
  const order: string[] = [];
  const spans = new Map<string, { end: number; start: number }>();

  for (const step of manifest.steps) {
    const existing = spans.get(step.beat);

    if (existing) {
      spans.set(step.beat, {
        end: Math.max(existing.end, step.tEnd),
        start: existing.start,
      });
      continue;
    }

    order.push(step.beat);
    spans.set(step.beat, { end: step.tEnd, start: step.tStart });
  }

  return order.map((beat) => {
    const span = spans.get(beat) ?? { end: 0, start: 0 };

    return {
      audioSeconds: 0,
      beat,
      extendSeconds: 0,
      narrationStart: span.start,
      videoEnd: span.end,
      videoSeconds: span.end - span.start,
      videoStart: span.start,
    };
  });
};

/** @description `mm:ss` to seconds. Beat and cue labels are both written that way. */
export const beatSeconds = (label: string): number => {
  const [minutes = '0', seconds = '0'] = label.split(':');

  return Number(minutes) * 60 + Number(seconds);
};

/**
 * @description Which beat a narration cue belongs to.
 *
 * The cue's own time decides, against the episode's beat times: the beat it falls
 * in is the last one that has started. A cue at 0:11 belongs to the beat that
 * began at 0:09, whether or not any other variant put a cue at 0:09.
 *
 * Returns -1 for a cue that starts before the first beat, which is a script error
 * rather than something to silently absorb.
 *
 * This replaces POSITIONAL matching — Nth narration beat to Nth flow beat — and
 * the replacement is not cosmetic. Under the old rule a flow beat the script had
 * no line for did not go unnarrated: it consumed the slot, and every beat after it
 * inherited the previous beat's line. Video 05 shipped a take where "and there it
 * is, in the dashboard" played five seconds before the dashboard appeared. Cue
 * times cannot drift that way, because a cue names when it speaks.
 *
 * @public
 */
export const beatIndexForCue = (
  beatTimes: readonly string[],
  cueTime: string,
): number => {
  const cue = beatSeconds(cueTime);
  let found = -1;

  for (const [index, beat] of beatTimes.entries()) {
    if (beatSeconds(beat) <= cue) {
      found = index;
      continue;
    }

    break;
  }

  return found;
};

/**
 * @description Match narration to beats and work out how much each beat has to be held.
 *
 * `beatTimes` are the episode's beat labels in order, and the manifest's spans are
 * the same beats as actually captured — the flow transcribes the beat list, so the
 * two are index-aligned and a length mismatch is a structural error worth naming.
 * Cues then land on beats by time rather than by position.
 */
export const planTimeline = (
  manifest: RecordingManifest,
  timings: NarrationTimings,
  beatTimes: readonly string[],
): readonly BeatPlan[] => {
  const spans = beatSpans(manifest);

  if (beatTimes.length > 0 && spans.length !== beatTimes.length) {
    console.warn(
      `timeline: ${manifest.flowId} captured ${String(spans.length)} beat(s) but its episode declares ${String(beatTimes.length)}.\n` +
        `          The flow transcribes the beat list, so these must agree; cue-to-beat\n` +
        `          mapping past the mismatch is guesswork. Captured: ${spans.map((span) => span.beat).join(', ')}`,
    );
  }

  // Audio per beat INDEX, resolved from each cue's own time.
  const audioByIndex = new Map<number, number>();

  for (const segment of timings.segments) {
    const index =
      beatTimes.length === 0 ? -1 : beatIndexForCue(beatTimes, segment.beat);

    if (index < 0) {
      console.warn(
        `timeline: cue at ${segment.beat} starts before the first beat — it has no beat to sit in and will not be held for.`,
      );
      continue;
    }

    audioByIndex.set(
      index,
      (audioByIndex.get(index) ?? 0) + segment.durationSeconds,
    );
  }

  const planned: BeatPlan[] = [];
  let offset = 0;

  for (const [index, span] of spans.entries()) {
    const audioSeconds = audioByIndex.get(index) ?? 0;
    const extendSeconds = Math.max(0, audioSeconds - span.videoSeconds);

    planned.push({
      audioSeconds,
      beat: span.beat,
      extendSeconds,
      narrationStart: span.videoStart + offset,
      videoEnd: span.videoEnd,
      videoSeconds: span.videoSeconds,
      videoStart: span.videoStart,
    });

    offset += extendSeconds;
  }

  return planned;
};

/**
 * @description Crop keyframes for the portrait export: the centre of each beat's region of
 * interest, clamped so the crop window stays inside the frame.
 *
 * Y is biased upward by half the bottom safe area, because the Shorts player draws
 * its own UI over the bottom of the frame — content centred vertically ends up
 * partly under the title and action rail.
 */
export const cropPath = (
  manifest: RecordingManifest,
  plans: readonly BeatPlan[],
  cropWidth: number,
  cropHeight: number,
  safeArea: SafeArea,
): readonly CropKeyframe[] => {
  const offsetByBeat = new Map<string, number>();
  let offset = 0;

  for (const plan of plans) {
    offsetByBeat.set(plan.beat, offset);
    offset += plan.extendSeconds;
  }

  const bias = (safeArea.bottom * cropHeight) / 2;
  const maxX = manifest.width - cropWidth;
  const maxY = Math.max(0, manifest.height - cropHeight);

  const keyframes = manifest.regions.map((region) => {
    const centreX = region.x + region.width / 2;
    const centreY = region.y + region.height / 2;

    return {
      atSeconds: region.atSeconds + (offsetByBeat.get(region.beat) ?? 0),
      x: Math.min(Math.max(0, centreX - cropWidth / 2), Math.max(0, maxX)),
      y: Math.min(Math.max(0, centreY - cropHeight / 2 - bias), maxY),
    };
  });

  // Always start from a keyframe at t=0 so the expression is defined everywhere.
  if (keyframes.length === 0 || (keyframes[0]?.atSeconds ?? 0) > 0) {
    const first = keyframes[0];

    keyframes.unshift({
      atSeconds: 0,
      x: first?.x ?? Math.max(0, maxX / 2),
      y: first?.y ?? 0,
    });
  }

  return keyframes;
};

/**
 * @description Build a piecewise-constant ffmpeg expression from crop keyframes.
 *
 * Constant per beat rather than interpolated on purpose: a crop that slides
 * continuously while the viewer is reading text is nauseating. The crop holds still
 * for a beat and cuts to the next position.
 */
export const cropExpression = (
  keyframes: readonly CropKeyframe[],
  axis: 'x' | 'y',
): string => {
  const first = keyframes[0];

  if (!first) {
    return '0';
  }

  let expression = String(Math.round(first[axis]));

  for (const keyframe of keyframes.slice(1)) {
    expression = `if(gte(t,${keyframe.atSeconds.toFixed(3)}),${String(Math.round(keyframe[axis]))},${expression})`;
  }

  return expression;
};
