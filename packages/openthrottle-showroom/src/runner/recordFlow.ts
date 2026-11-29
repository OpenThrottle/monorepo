/**
 * @description Drive one demo flow in a browser and write what it put on screen.
 * The recording core behind both `run.ts` (the CLI that records a whole episode)
 * and `captureTake.ts` (a still or a clip cut from one flow).
 *
 * Frames, the step-timing manifest and the per-beat text dumps the leak scan
 * reads all land under `outputDir`. The caller owns everything around it: the
 * heartbeat, the dirty-data check and what to do with the output.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Page } from 'playwright';
import { chromium } from 'playwright';

import type { ActionContext } from './actions.ts';
import { runStep, signIn, stepTarget } from './actions.ts';
import type { Capture } from './record.ts';
import { createCapture } from './record.ts';
import { toRegionSample } from './regions.ts';
import type {
  DemoFlow,
  ManifestStep,
  RecordingManifest,
  RegionSample,
} from './types.ts';

/**
 * @description Chrome kept out of frame. The editor deep-link buttons on the plan detail
 * toolbar (`PlanEditorActions`) embed a hard-coded absolute path in their
 * `cursor://` / `vscode://` / `claude://` targets, so they would put a real home
 * directory on camera. This is a recording workaround; the buttons themselves
 * want fixing in the app.
 *
 * The server-metrics strip is here for a different reason: it is real, wanted UI
 * (so the leak scan rightly passes it), but it is developer diagnostics on a
 * marketing video, and its RSS / heap / CPU numbers differ on every take — which
 * makes two recordings of the same flow gratuitously non-identical. Hidden at the
 * recording layer rather than gated in the component, because the panel belongs in
 * the app.
 */
const HIDE_FOR_RECORDING = [
  '[data-testid="GlobalDevToolbar"]',
  '[data-testid="GlobalMetrics"]',
  'a[href^="cursor://"]',
  'a[href^="vscode://"]',
  'a[href^="claude://"]',
];

/**
 * @description Budget for one region-of-interest measurement. A region either exists at the
 * moment we look or it does not — there is nothing to wait for, because the step
 * that would create it has already run.
 *
 * Playwright's default is 30s, and `boundingBox()` inherits it. A selector that
 * never matches therefore burned 30s per attempt and the `.catch()` swallowed it,
 * so the run still reported success: one wrong selector turned a 54-second
 * recording into 264 seconds with no error and no warning.
 */
const REGION_SAMPLE_TIMEOUT_MS = 750;

/**
 * @description How many times to look for a beat's region before giving up on it. More than one
 * because a region can legitimately be missing on the first step of a beat and
 * present a step later; bounded, because an unmatched selector must cost a fixed
 * amount of time rather than one timeout per remaining step.
 */
const REGION_SAMPLE_ATTEMPTS = 3;

export interface RecordFlowOptions {
  readonly baseUrl: string;
  /** False for a still: no screencast, so no frames and no concat list. */
  readonly captureFrames: boolean;
  /** The frame the screencast emits; equal to `viewport` for landscape. */
  readonly captureSize: { readonly height: number; readonly width: number };
  readonly colorScheme: 'dark' | 'light';
  readonly deviceScaleFactor: number;
  readonly fps: number;
  readonly headed: boolean;
  /**
   * Called after the last step of each beat, with the page still in that beat's
   * final state. Used to take a still at a beat's end.
   */
  readonly onBeatEnd: ((beat: string, page: Page) => Promise<void>) | undefined;
  readonly outputDir: string;
  /** Measure each beat's region of interest, which only the portrait crop reads. */
  readonly sampleRegions: boolean;
  /** Stop once this beat's last step has run. Absent runs the whole flow. */
  readonly stopAfterBeat: string | undefined;
  /** The CSS layout the app sees. */
  readonly viewport: { readonly height: number; readonly width: number };
}

export interface RecordFlowResult {
  readonly manifest: RecordingManifest;
  readonly textDir: string;
}

/**
 * @description Each step's beat after inheritance: a step without a `beat`
 * continues the previous one, starting from `open`.
 */
const resolveStepBeats = (flow: DemoFlow): readonly string[] => {
  const beats: string[] = [];
  let current = 'open';

  for (const step of flow.steps) {
    current = step.beat ?? current;
    beats.push(current);
  }

  return beats;
};

/**
 * @description The file a beat's text dump is written to. Both the recorder and
 * the take scan derive it from here, so they cannot disagree about which dump
 * belongs to which beat.
 */
export const beatDumpFileName = (label: string): string => {
  return `${label.replaceAll(/[^a-z0-9-]/gi, '_')}.txt`;
};

export const recordFlow = async (
  flow: DemoFlow,
  options: RecordFlowOptions,
): Promise<RecordFlowResult> => {
  const { outputDir, viewport } = options;
  const { captureSize } = options;
  const email = process.env.DEMO_USER_EMAIL ?? 'ada@atlasworks.example';
  const password = process.env.DEMO_USER_PASSWORD ?? 'DemoThrottle2026!';

  mkdirSync(outputDir, { recursive: true });

  // Text dumps for the leak scan. Every beat's visible text is written out so
  // `scan/leak-scan.ts` can check what was ON SCREEN rather than what we intended to
  // put there. This is the automated half of the publish checklist: no OCR needed,
  // because the DOM already knows.
  // Cleared per take, the way `record.ts` clears `frames/`. Beat labels change as a
  // flow is edited, so a dump from an earlier take outlives the beat it belonged to
  // and the leak scan reads it as part of this recording — a gate that reports on
  // footage nobody shot is worse than no gate.
  const textDir = join(outputDir, 'text');
  rmSync(textDir, { force: true, recursive: true });
  mkdirSync(textDir, { recursive: true });

  const browser = await chromium.launch({ headless: !options.headed });

  try {
    const context = await browser.newContext({
      // Dark, always: headless Chromium defaults to light and every overlay card is
      // designed on the brand near-black.
      colorScheme: options.colorScheme,
      deviceScaleFactor: options.deviceScaleFactor,
      reducedMotion: 'no-preference',
      viewport,
    });

    const page = await context.newPage();
    const actionContext: ActionContext = {
      baseUrl: options.baseUrl,
      hideSelectors: HIDE_FOR_RECORDING,
      page,
      surfaces: flow.surfaces ?? {},
    };

    // Sign in BEFORE capture starts. A screencast must open on the payoff, not on a
    // login form, so the login is setup rather than content.
    await signIn(actionContext, { email, password });

    const session = options.captureFrames
      ? await context.newCDPSession(page)
      : null;
    let capture: Capture | null = null;

    if (session !== null) {
      capture = await createCapture(session, outputDir, captureSize);
    }

    const steps: ManifestStep[] = [];
    const started = process.hrtime.bigint();
    const elapsed = (): number => {
      return Number(process.hrtime.bigint() - started) / 1e9;
    };

    await capture?.start();

    let beat = 'open';
    const regions: RegionSample[] = [];
    const sampledBeats = new Set<string>();

    /** Attempts spent per beat, so a bad selector cannot be retried forever. */
    const regionAttempts = new Map<string, number>();

    const dumpedBeats = new Set<string>();

    /**
     * Write a beat's visible text for the leak scan to read.
     *
     * Called TWICE per beat: once on the beat's first step (`<beat>`) and once as the
     * beat hands over (`<beat>-end`). One dump is not enough, because a beat's most
     * revealing frame is usually its last — the text that was typed, the block that
     * was revealed, the row that finished loading. `leak-scan.ts` globs `*.txt`, so
     * both dumps are scanned, and a beat whose content never changed just writes the
     * same text twice. A missed frame costs a disclosure; a duplicate costs a file.
     */
    const dumpBeatText = async (label: string): Promise<void> => {
      if (dumpedBeats.has(label)) {
        return;
      }

      const text = await page
        .locator('body')
        .innerText()
        .catch(() => '');

      if (text.length === 0) {
        return;
      }

      dumpedBeats.add(label);
      writeFileSync(join(textDir, beatDumpFileName(label)), text, 'utf8');
    };

    /**
     * Sample where the beat's region of interest sits on screen, the first time we
     * see that beat. Measured after the step so the layout has settled, converted to
     * frame pixels, and bounded: at most `REGION_SAMPLE_ATTEMPTS` looks of
     * `REGION_SAMPLE_TIMEOUT_MS` each, so a selector that never matches costs a beat
     * ~2s rather than 30s for every remaining step of the flow.
     */
    const sampleRegion = async (label: string): Promise<void> => {
      const selector = flow.regionOfInterest?.[label];

      if (!selector || sampledBeats.has(label)) {
        return;
      }

      const attempts = regionAttempts.get(label) ?? 0;

      if (attempts >= REGION_SAMPLE_ATTEMPTS) {
        return;
      }

      regionAttempts.set(label, attempts + 1);

      const box = await page
        .locator(selector)
        .first()
        .boundingBox({ timeout: REGION_SAMPLE_TIMEOUT_MS })
        .catch(() => null);

      if (!box) {
        return;
      }

      sampledBeats.add(label);
      regions.push(
        toRegionSample(
          box,
          { atSeconds: elapsed(), beat: label },
          viewport,
          captureSize,
        ),
      );
    };

    const stepBeats = resolveStepBeats(flow);

    /* eslint-disable no-await-in-loop -- a flow is a sequence; steps must not overlap */
    for (const [index, step] of flow.steps.entries()) {
      // Dump the OUTGOING beat before the incoming step runs: the page is still in the
      // previous beat's final state at this point, and one step later it is not.
      if (step.beat !== undefined && step.beat !== beat) {
        await dumpBeatText(`${beat}-end`);
      }

      beat = step.beat ?? beat;
      const tStart = elapsed();
      await runStep(actionContext, step);
      steps.push({
        beat,
        kind: step.kind,
        narrationCue: `${flow.id}:${beat}`,
        tEnd: elapsed(),
        tStart,
        ...(stepTarget(step) === undefined ? {} : { target: stepTarget(step) }),
      });

      if (options.sampleRegions) {
        await sampleRegion(beat);
      }

      await dumpBeatText(beat);

      if (stepBeats[index + 1] === beat) {
        continue;
      }

      await options.onBeatEnd?.(beat, page);

      if (beat === options.stopAfterBeat) {
        break;
      }
    }
    /* eslint-enable no-await-in-loop */

    // Stamped the instant the flow ends, before any teardown, and handed to the
    // capture so the final frame is held for the flow's closing dwell and not also for
    // however long the frame writer takes to drain.
    const endedAt = Date.now() / 1_000;
    const wallSeconds = elapsed();
    await capture?.stop(endedAt);
    await dumpBeatText(`${beat}-end`);

    // A declared region that never resolved is a broken flow, not a detail: the
    // assembler falls back to a centred crop, so the Short silently frames the wrong
    // thing. Name the beat and the selector rather than letting the run look clean.
    const declaredRegions = Object.entries(flow.regionOfInterest ?? {});
    const unresolved = declaredRegions.filter(
      ([label]) => options.sampleRegions && !sampledBeats.has(label),
    );

    for (const [label, selector] of unresolved) {
      console.warn(
        `run: WARNING regionOfInterest['${label}'] never resolved after ${String(REGION_SAMPLE_ATTEMPTS)} attempt(s) — selector: ${selector}`,
      );
    }

    if (unresolved.length > 0) {
      console.warn(
        `run: WARNING ${String(unresolved.length)} of ${String(Object.keys(flow.regionOfInterest ?? {}).length)} declared region(s) unresolved; the portrait crop will fall back to centre framing for those beats`,
      );
    }

    await context.close();

    const manifest: RecordingManifest = {
      flowId: flow.id,
      fps: options.fps,
      frames: capture?.frameCount() ?? 0,
      // Frame dimensions, not the CSS viewport: the assembler crops frames, and
      // `regions` above are already converted to this space.
      height: captureSize.height,
      portraitStrategy: flow.portraitStrategy ?? 'crop',
      regionOfInterest: flow.regionOfInterest ?? {},
      regions,
      steps,
      wallSeconds,
      width: captureSize.width,
    };

    return { manifest, textDir };
  } finally {
    await browser.close();
  }
};
