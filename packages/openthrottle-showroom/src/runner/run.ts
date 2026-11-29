#!/usr/bin/env node
/**
 * @description Record one demo flow. Flow in, raw frames plus a step-timing
 * manifest out; the assembly stage turns those into a master.
 *
 *   pnpm exec tsx runner/run.ts --flow 03-first-plan
 *
 * Options:
 *   --flow <id>     flow to record (required); looked up in ../episodes/flows.ts
 *   --allow-dirty   record a mutating flow without a fresh seed (see ./dirty.ts)
 *   --headed        run with a visible browser, for debugging a flow
 *   --base <url>    app under test (default http://localhost:6020)
 *   --portrait      record a SECOND pass at the portrait viewport, into
 *                   output/<slug>/portrait/. See "Portrait" below.
 *
 * Portrait: a 9:16 export derived from a 1920-wide capture is a compromise either
 * way — cropping clips a table at both edges, and fitting shrinks the text to
 * unreadable. Recording the same flow again lets the app's own responsive layout do
 * the work, which is what makes a Short legible. Prefer it for any flow whose
 * content is wider than a phone.
 *
 * The portrait pass lays out at a MOBILE viewport (`recording.portraitViewport`,
 * 540x960) and captures 1080x1920: with deviceScaleFactor 2 the page renders at
 * exactly the frame size, so nothing is upscaled, but the app is below its 768px
 * mobile breakpoint and picks its phone layout. Recording at the Short's own 1080
 * CSS pixels put us ABOVE that breakpoint — the app rendered its desktop layout,
 * sidebar and all, and roughly 60% of the frame was empty background.
 *
 * The app must already be serving a PRODUCTION build against the DEMO database —
 * see ../README.md. Recording the dev server is not representative, and recording
 * the dev database is a leak.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import { getFlow } from '../episodes/flows.ts';
import { isDemoDataDirty } from './dirty.ts';
import { loadFormat, outputRoot, repositoryRoot } from './format.ts';
import {
  startLiveRunHeartbeat,
  stopLiveRunHeartbeat,
} from './live-run-heartbeat.ts';
import { recordFlow } from './recordFlow.ts';
import type { DemoFlow } from './types.ts';

const argValue = (name: string): string | undefined => {
  const index = process.argv.indexOf(`--${name}`);

  return index === -1 ? undefined : process.argv[index + 1];
};

const main = async (): Promise<void> => {
  const flowId = argValue('flow');

  if (!flowId) {
    console.error('run: --flow <id> is required (e.g. --flow 03-first-plan)');
    process.exit(1);
  }

  const format = loadFormat();
  const baseUrl =
    argValue('base') ?? process.env.DEMO_BASE_URL ?? 'http://localhost:6020';

  // Registry lookup, not a dynamic import of a path built from the argument.
  // The old form turned a typo into a module-resolution stack trace and a
  // genuinely unwritten flow into the same stack trace, with nothing to tell
  // them apart and no list of what you COULD have asked for. `getFlow` throws
  // one message naming every recordable episode, and it is typechecked.
  let flow: DemoFlow;

  try {
    flow = getFlow(flowId);
  } catch (error) {
    console.error(`run: ${toErrorMessage(error)}`);
    process.exit(1);
  }

  // A mutating flow filmed against a database it has already dirtied records the
  // duplicate its last take left behind. Refuse, and say exactly how to fix it —
  // `--allow-dirty` is there for the case where you have re-seeded by some route
  // this check cannot see, not as the way past a real warning.
  if (flow.mutates === true && !process.argv.includes('--allow-dirty')) {
    const verdict = isDemoDataDirty(flowId);

    if (verdict.dirty) {
      console.error(`run: refusing to record — ${verdict.reason}`);
      console.error(
        'run: re-seed first:\n' +
          '       sh packages/openthrottle-showroom/src/scripts/seed-demo.sh --reset\n' +
          '     or pass --allow-dirty if you have already reset the demo workspace another way.',
      );
      process.exit(1);
    }
  }

  // A flow that films a run in progress needs one that STAYS in progress, and
  // the seed deliberately gives it the opposite.
  const heartbeat = await startLiveRunHeartbeat(flow, undefined);

  const isPortrait = process.argv.includes('--portrait');
  const outputDir = isPortrait
    ? join(outputRoot(), flowId, 'portrait')
    : join(outputRoot(), flowId);

  // Two sizes, deliberately distinct for the portrait pass: `viewport` is the CSS
  // layout the app sees, `captureSize` is the frame the screencast emits. They are
  // equal for landscape; for portrait the app lays out narrow (mobile) while the
  // frame stays at the Short's full 1080x1920.
  const viewport = isPortrait
    ? format.recording.portraitViewport
    : format.recording.viewport;
  const captureSize = isPortrait
    ? { height: format.formats.short.height, width: format.formats.short.width }
    : format.recording.viewport;

  const { manifest } = await recordFlow(flow, {
    baseUrl,
    captureFrames: true,
    captureSize,
    colorScheme: format.recording.colorScheme,
    deviceScaleFactor: format.recording.deviceScaleFactor,
    fps: format.formats.short.fps,
    headed: process.argv.includes('--headed'),
    onBeatEnd: undefined,
    outputDir,
    sampleRegions: true,
    stopAfterBeat: undefined,
    viewport,
  });

  writeFileSync(
    join(outputDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );

  console.log(
    `run: ${flow.id}${isPortrait ? ' (portrait)' : ''} — ${manifest.wallSeconds.toFixed(2)}s, ${String(manifest.steps.length)} steps, ${String(manifest.frames)} frames`,
  );
  console.log(`run: ${outputDir.replace(repositoryRoot(), '.')}`);

  // SIGINT rather than SIGKILL: the heartbeat settles the run back to COMPLETED
  // on the way out, which is what returns the workspace to the seeded rule. A
  // run the flow itself killed keeps the terminal status the take just showed.
  await stopLiveRunHeartbeat(heartbeat);
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
