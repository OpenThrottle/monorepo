import type {
  ClipMediaSpec,
  ScreenshotMediaSpec,
} from '@openthrottle/openthrottle-social';

import type { TakeSpec } from './take-types.ts';

/**
 * @description The showroom take a social media spec asks for, one to one. `tweetIndex` and `alt`
 * belong to the post, not to the picture, so they are left behind.
 */
export const toTakeSpec = (
  spec: ClipMediaSpec | ScreenshotMediaSpec,
): TakeSpec => {
  if (spec.kind === 'clip') {
    return {
      flowId: spec.flowId,
      fromBeat: spec.fromBeat,
      kind: 'clip',
      maxSeconds: spec.maxSeconds,
      toBeat: spec.toBeat,
    };
  }

  if (spec.capture.kind === 'flow') {
    return {
      capture: {
        beat: spec.capture.beat,
        flowId: spec.capture.flowId,
        kind: 'flow',
      },
      kind: 'screenshot',
    };
  }

  return {
    capture: {
      demoState: spec.capture.demoState,
      kind: 'surface',
      path: spec.capture.path,
    },
    kind: 'screenshot',
  };
};
