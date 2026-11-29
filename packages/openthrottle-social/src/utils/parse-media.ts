import { isRecord } from '@openthrottle/nodejs-utils';

import {
  CLIP_MAX_SECONDS,
  CLIP_MIN_SECONDS,
  MEDIA_ALT_MAX_LENGTH,
} from '../config/social-post.ts';
import type {
  CaptureSpec,
  ClipCaptureSpec,
  MediaAsset,
  MediaScan,
  MediaSpec,
  Result,
  ScreenshotCaptureSpec,
  SocialPostParseError,
  StillCapture,
  UploadedMedia,
} from '../types/social-post.ts';

/**
 * @description A capture or media field that did not parse: the shape error alone, with its path.
 * @public
 */
export type MediaShapeError = Extract<
  SocialPostParseError,
  { readonly kind: 'invalid-shape' }
>;

type ParseResult<TValue> = Result<TValue, MediaShapeError>;
type Rec = Readonly<Record<string, unknown>>;

const ok = <TValue>(value: TValue): ParseResult<TValue> => {
  return { ok: true, value };
};

const fail = <TValue>(path: string, message: string): ParseResult<TValue> => {
  return { error: { kind: 'invalid-shape', message, path }, ok: false };
};

const readText = (
  record: Rec,
  key: string,
  at: string,
): ParseResult<string> => {
  const value = record[key];

  if (typeof value !== 'string' || value.trim() === '') {
    return fail(`${at}.${key}`, 'must be a non-empty string');
  }

  return ok(value);
};

const readIndex = (
  record: Rec,
  key: string,
  at: string,
): ParseResult<number> => {
  const value = record[key];

  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return fail(`${at}.${key}`, 'must be a non-negative integer');
  }

  return ok(value);
};

const readPositiveInt = (
  record: Rec,
  key: string,
  at: string,
): ParseResult<number> => {
  const value = record[key];

  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    return fail(`${at}.${key}`, 'must be a positive integer');
  }

  return ok(value);
};

const readIso = (record: Rec, key: string, at: string): ParseResult<string> => {
  const value = record[key];

  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    return fail(`${at}.${key}`, 'must be an ISO timestamp');
  }

  return ok(value);
};

const readAlt = (record: Rec): ParseResult<string> => {
  const alt = readText(record, 'alt', 'media');

  if (!alt.ok) {
    return alt;
  }

  if ([...alt.value].length > MEDIA_ALT_MAX_LENGTH) {
    return fail('media.alt', 'must be 1000 characters or less');
  }

  return alt;
};

const readCapture = (value: unknown): ParseResult<StillCapture> => {
  if (!isRecord(value)) {
    return fail('media.capture', 'must be an object');
  }

  if (value['kind'] === 'flow') {
    const flowId = readText(value, 'flowId', 'media.capture');
    const beat = readIndex(value, 'beat', 'media.capture');

    if (!flowId.ok) {
      return flowId;
    }

    return beat.ok
      ? ok({ beat: beat.value, flowId: flowId.value, kind: 'flow' })
      : beat;
  }

  if (value['kind'] === 'surface') {
    const demoState = readText(value, 'demoState', 'media.capture');
    const path = readText(value, 'path', 'media.capture');

    if (!demoState.ok) {
      return demoState;
    }

    if (!path.ok) {
      return path;
    }

    if (!path.value.startsWith('/')) {
      return fail('media.capture.path', 'must be a route path starting with /');
    }

    return ok({
      demoState: demoState.value,
      kind: 'surface',
      path: path.value,
    });
  }

  return fail('media.capture.kind', 'must be "flow" or "surface"');
};

const readClip = (record: Rec): ParseResult<ClipCaptureSpec> => {
  const flowId = readText(record, 'flowId', 'media');
  const fromBeat = readIndex(record, 'fromBeat', 'media');
  const toBeat = readIndex(record, 'toBeat', 'media');

  if (!flowId.ok) {
    return flowId;
  }

  if (!fromBeat.ok) {
    return fromBeat;
  }

  if (!toBeat.ok) {
    return toBeat;
  }

  if (toBeat.value < fromBeat.value) {
    return fail('media.toBeat', 'must not be before fromBeat');
  }

  const maxSeconds = record['maxSeconds'] ?? CLIP_MAX_SECONDS;
  const isBounded =
    typeof maxSeconds === 'number' &&
    maxSeconds >= CLIP_MIN_SECONDS &&
    maxSeconds <= CLIP_MAX_SECONDS;

  if (!isBounded) {
    return fail('media.maxSeconds', 'a clip is 5 to 30 seconds');
  }

  return ok({
    flowId: flowId.value,
    fromBeat: fromBeat.value,
    kind: 'clip',
    maxSeconds,
    toBeat: toBeat.value,
  });
};

const readScreenshot = (record: Rec): ParseResult<ScreenshotCaptureSpec> => {
  const capture = readCapture(record['capture']);

  return capture.ok
    ? ok({ capture: capture.value, kind: 'screenshot' })
    : capture;
};

/**
 * @description Read what to capture (a `screenshot` or a `clip`) from an untrusted value, leaving
 * out the post fields `alt` and `tweetIndex`. The one set of capture rules: the media spec parser
 * and showroom's take parser both use it. Never throws.
 * @public
 */
export const parseCaptureSpec = (value: unknown): ParseResult<CaptureSpec> => {
  if (!isRecord(value)) {
    return fail('media', 'a capture spec must be an object');
  }

  if (value['kind'] === 'clip') {
    return readClip(value);
  }

  if (value['kind'] === 'screenshot') {
    return readScreenshot(value);
  }

  return fail('media.kind', 'must be "screenshot" or "clip"');
};

const readObjectSpec = (record: Rec): ParseResult<MediaSpec> => {
  const kind = record['kind'];

  if (kind === 'manual') {
    const note = readText(record, 'note', 'media');

    return note.ok ? ok({ kind, note: note.value }) : note;
  }

  if (kind !== 'screenshot' && kind !== 'clip') {
    return fail('media.kind', 'must be "screenshot", "clip" or "manual"');
  }

  const alt = readAlt(record);
  const tweetIndex = readIndex(record, 'tweetIndex', 'media');

  if (!alt.ok) {
    return alt;
  }

  if (!tweetIndex.ok) {
    return tweetIndex;
  }

  const capture = parseCaptureSpec(record);

  if (!capture.ok) {
    return capture;
  }

  return ok({
    ...capture.value,
    alt: alt.value,
    tweetIndex: tweetIndex.value,
  });
};

/**
 * @description Read the `media` field: absent, a legacy free-text string (read as a `manual` spec
 * with that note), or a spec object. Never throws.
 */
export const parseMediaSpec = (
  value: unknown,
): ParseResult<MediaSpec | undefined> => {
  if (value === undefined || value === null) {
    return ok(undefined);
  }

  if (typeof value === 'string') {
    return value.trim() === ''
      ? fail('media', 'media must be a non-empty string when set')
      : ok({ kind: 'manual', note: value });
  }

  if (!isRecord(value)) {
    return fail('media', 'media must be a spec object or a string');
  }

  return readObjectSpec(value);
};

/**
 * @description A spec's `tweetIndex` must name a tweet that exists: 0 for single and poll posts,
 * below the tweet count for a thread. `undefined` when it does.
 */
export const checkTweetIndex = (
  spec: MediaSpec | undefined,
  tweetCount: number,
): SocialPostParseError | undefined => {
  if (spec === undefined || spec.kind === 'manual') {
    return undefined;
  }

  if (spec.tweetIndex < tweetCount) {
    return undefined;
  }

  return {
    kind: 'invalid-shape',
    message: `must be below ${tweetCount}, the number of tweets in the post`,
    path: 'media.tweetIndex',
  };
};

const readScan = (value: unknown): ParseResult<MediaScan> => {
  if (!isRecord(value) || typeof value['ok'] !== 'boolean') {
    return fail('mediaAsset.scan', 'must be { ok, errors, warnings }');
  }

  const errors = readIndex(value, 'errors', 'mediaAsset.scan');
  const warnings = readIndex(value, 'warnings', 'mediaAsset.scan');

  if (!errors.ok) {
    return errors;
  }

  if (!warnings.ok) {
    return warnings;
  }

  return ok({
    errors: errors.value,
    ok: value['ok'],
    warnings: warnings.value,
  });
};

/** @description Read the `mediaAsset` field. Never throws. */
export const parseMediaAsset = (
  value: unknown,
): ParseResult<MediaAsset | undefined> => {
  if (value === undefined || value === null) {
    return ok(undefined);
  }

  if (!isRecord(value)) {
    return fail('mediaAsset', 'mediaAsset must be an object when set');
  }

  const path = readText(value, 'path', 'mediaAsset');
  const sha256 = readText(value, 'sha256', 'mediaAsset');
  const specHash = readText(value, 'specHash', 'mediaAsset');
  const width = readPositiveInt(value, 'width', 'mediaAsset');
  const height = readPositiveInt(value, 'height', 'mediaAsset');
  const renderedAt = readIso(value, 'renderedAt', 'mediaAsset');
  const scan = readScan(value['scan']);
  const duration = value['durationSeconds'];
  const hasDuration = duration !== undefined && duration !== null;

  if (hasDuration && (typeof duration !== 'number' || duration <= 0)) {
    return fail('mediaAsset.durationSeconds', 'must be a positive number');
  }

  for (const field of [path, sha256, specHash, width, height, renderedAt]) {
    if (!field.ok) {
      return field;
    }
  }

  if (!scan.ok) {
    return scan;
  }

  if (
    !path.ok ||
    !sha256.ok ||
    !specHash.ok ||
    !width.ok ||
    !height.ok ||
    !renderedAt.ok
  ) {
    return fail('mediaAsset', 'invalid');
  }

  return ok({
    durationSeconds: hasDuration ? duration : undefined,
    height: height.value,
    path: path.value,
    renderedAt: renderedAt.value,
    scan: scan.value,
    sha256: sha256.value,
    specHash: specHash.value,
    width: width.value,
  });
};

/** @description Read the `uploadedMedia` field. Never throws. */
export const parseUploadedMedia = (
  value: unknown,
): ParseResult<UploadedMedia | undefined> => {
  if (value === undefined || value === null) {
    return ok(undefined);
  }

  if (!isRecord(value)) {
    return fail('uploadedMedia', 'uploadedMedia must be an object when set');
  }

  const expiresAt = readIso(value, 'expiresAt', 'uploadedMedia');
  const mediaId = readText(value, 'mediaId', 'uploadedMedia');
  const specHash = readText(value, 'specHash', 'uploadedMedia');

  if (!expiresAt.ok) {
    return expiresAt;
  }

  if (!mediaId.ok) {
    return mediaId;
  }

  if (!specHash.ok) {
    return specHash;
  }

  return ok({
    expiresAt: expiresAt.value,
    mediaId: mediaId.value,
    specHash: specHash.value,
  });
};
