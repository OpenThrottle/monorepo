import { createHash } from 'node:crypto';

import { MEDIA_MIME_TYPES } from '../config/social-post.ts';
import type {
  ClipMediaSpec,
  MediaAsset,
  Result,
  ScreenshotMediaSpec,
  SocialPost,
} from '../types/social-post.ts';
import type { MediaUploadPlan } from './getMediaUploadPlan.ts';
import { getMediaUploadPlan } from './getMediaUploadPlan.ts';

/**
 * @description Which check kept a rendered asset from being posted.
 * @public
 */
export type MediaBlockReason =
  | 'file-missing'
  | 'missing'
  | 'poll-with-media'
  | 'scan-failed'
  | 'sha-mismatch'
  | 'stale'
  | 'unsupported-type';

/**
 * @description A rendered asset that passed every check, ready to upload.
 * @public
 */
export interface PostableMedia {
  readonly asset: MediaAsset;
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly kind: 'image' | 'video';
  readonly mimeType: string;
  readonly plan: MediaUploadPlan;
  readonly spec: ClipMediaSpec | ScreenshotMediaSpec;
}

/**
 * @description Why an asset is not postable.
 * @public
 */
export interface MediaCheckFailure {
  readonly detail: string;
  readonly reason: MediaBlockReason;
}

const failure = (
  reason: MediaBlockReason,
  detail: string,
): Result<never, MediaCheckFailure> => {
  return { error: { detail, reason }, ok: false };
};

/**
 * @description The hard gate on a screenshot or clip: the post goes out only if its `mediaAsset`
 * is present, the file exists, the file's sha256 matches, the leak scan passed, and the asset was
 * rendered from the current spec hash. The first check to fail is returned; nothing throws.
 * Polls cannot carry media on X, so a poll with media fails first.
 * @public
 */
export const checkMediaAsset = async (options: {
  readonly computeSpecHash: (
    spec: ClipMediaSpec | ScreenshotMediaSpec,
  ) => Promise<Result<string, string>>;
  readonly post: SocialPost;
  readonly readFile: (
    path: string,
  ) => Promise<Result<Uint8Array<ArrayBuffer>, string>>;
  readonly spec: ClipMediaSpec | ScreenshotMediaSpec;
}): Promise<Result<PostableMedia, MediaCheckFailure>> => {
  const { post, spec } = options;
  const { mediaAsset: asset } = post;

  if (post.kind === 'poll') {
    return failure('poll-with-media', 'X does not allow media on a poll');
  }

  if (asset === undefined) {
    return failure('missing', 'the task has no rendered mediaAsset yet');
  }

  const file = await options.readFile(asset.path);

  if (!file.ok) {
    return failure('file-missing', `${asset.path}: ${file.error}`);
  }

  const sha256 = createHash('sha256').update(file.value).digest('hex');

  if (sha256 !== asset.sha256) {
    return failure(
      'sha-mismatch',
      `${asset.path} hashes to ${sha256}, the task recorded ${asset.sha256}`,
    );
  }

  const kind = spec.kind === 'clip' ? 'video' : 'image';
  const extension = asset.path.split('.').at(-1)?.toLowerCase() ?? '';
  const mimeType = MEDIA_MIME_TYPES[extension];

  if (mimeType === undefined || !mimeType.startsWith(`${kind}/`)) {
    return failure(
      'unsupported-type',
      `${asset.path} is not a ${kind === 'video' ? '.mp4' : '.png or .jpg'} file`,
    );
  }

  if (!asset.scan.ok) {
    return failure(
      'scan-failed',
      `the leak scan reported ${asset.scan.errors} error(s) and ${asset.scan.warnings} warning(s)`,
    );
  }

  const current = await options.computeSpecHash(spec);

  if (!current.ok) {
    return failure(
      'stale',
      `the current spec hash could not be computed: ${current.error}`,
    );
  }

  if (current.value !== asset.specHash) {
    return failure(
      'stale',
      `rendered from spec hash ${asset.specHash}, the current one is ${current.value}; render it again`,
    );
  }

  return {
    ok: true,
    value: {
      asset,
      bytes: file.value,
      kind,
      mimeType,
      plan: getMediaUploadPlan(kind, file.value.byteLength),
      spec,
    },
  };
};
