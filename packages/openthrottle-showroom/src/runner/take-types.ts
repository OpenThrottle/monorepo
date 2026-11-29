/**
 * @description The input and output shapes of take capture: a capture spec in, a
 * still or a clip out.
 *
 * The spec types are the social package's capture-only shapes, not copies of them:
 * showroom depends on `@openthrottle/openthrottle-social`, so the media vocabulary
 * is defined there once and the dependency only runs one way.
 */

import type {
  CaptureSpec,
  ClipCaptureSpec,
  FlowStillCapture,
  Result,
  ScreenshotCaptureSpec,
  StillCapture,
  SurfaceStillCapture,
} from '@openthrottle/openthrottle-social';

import type { TakeScan } from '../scan/scanTake.ts';

/**
 * @description A still of the END of one beat of a registered flow. `beat` is a
 * zero-based index into the flow's beats, in the order the recording enters them
 * (`flowBeats`).
 * @public
 */
export type TakeFlowStill = FlowStillCapture;

/**
 * @description A still of a route: sign in, open `path`, let it settle. v2 only
 * knows the `seeded` demo state, the fresh demo seed.
 * @public
 */
export type TakeSurfaceStill = SurfaceStillCapture;

/** @public */
export type TakeStillCapture = StillCapture;

/** @public */
export type TakeScreenshotSpec = ScreenshotCaptureSpec;

/**
 * @description The frames from the START of `fromBeat` to the END of `toBeat`
 * (both inclusive, zero-based beat indices), trimmed to `maxSeconds` (5 to 30).
 * @public
 */
export type TakeClipSpec = ClipCaptureSpec;

/**
 * @description What to capture.
 * @public
 */
export type TakeSpec = CaptureSpec;

/**
 * @description The failures that carry only a message.
 * @public
 */
export type TakeMessageErrorKind =
  | 'bad-spec'
  | 'dirty-demo-data'
  | 'encode-failed'
  | 'record-failed'
  | 'unknown-beat'
  | 'unknown-flow'
  | 'unsupported-demo-state';

/**
 * @description What went wrong, without throwing. Only a `leak-scan-failed` error
 * carries the `scan` that refused the take.
 * @public
 */
export type TakeError =
  | {
      readonly kind: 'leak-scan-failed';
      readonly message: string;
      readonly scan: TakeScan;
    }
  | {
      readonly kind: TakeMessageErrorKind;
      readonly message: string;
    };

/**
 * @description What a take wrote. `durationSeconds` is `undefined` for a still.
 * @public
 */
export interface TakeAsset {
  readonly durationSeconds: number | undefined;
  readonly height: number;
  readonly path: string;
  readonly scan: TakeScan;
  readonly sha256: string;
  /** The hash of the spec this was captured from; also the file's name. */
  readonly specHash: string;
  readonly width: number;
}

/**
 * @description Success or failure, without throwing.
 * @public
 */
export type TakeResult<TValue> = Result<TValue, TakeError>;
