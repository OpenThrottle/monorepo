import { X_MEDIA_CHUNK_BYTES } from '../config/x-api.ts';

/** @description How an asset goes to X: one request for a still, an init/append/finalize run for a clip. */
export type MediaUploadPlan =
  | { readonly chunks: number; readonly mode: 'chunked' }
  | { readonly chunks: 1; readonly mode: 'simple' };

/**
 * @description The upload plan for an asset: a still is a simple upload, a clip is chunked into
 * segments of at most {@link X_MEDIA_CHUNK_BYTES}.
 */
export const getMediaUploadPlan = (
  kind: 'image' | 'video',
  totalBytes: number,
): MediaUploadPlan => {
  if (kind === 'image') {
    return { chunks: 1, mode: 'simple' };
  }

  return {
    chunks: Math.max(1, Math.ceil(totalBytes / X_MEDIA_CHUNK_BYTES)),
    mode: 'chunked',
  };
};
