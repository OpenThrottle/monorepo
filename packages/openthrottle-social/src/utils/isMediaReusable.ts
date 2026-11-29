import { X_MEDIA_REUSE_MARGIN_MS } from '../config/x-api.ts';
import type { UploadedMedia } from '../types/social-post.ts';

/**
 * @description Whether a recorded upload can still be attached: it was made from this exact spec
 * hash and has more than {@link X_MEDIA_REUSE_MARGIN_MS} left before X drops it.
 */
export const isMediaReusable = (
  uploaded: UploadedMedia | undefined,
  specHash: string,
  now: Date,
): boolean => {
  if (uploaded === undefined || uploaded.specHash !== specHash) {
    return false;
  }

  return (
    Date.parse(uploaded.expiresAt) - now.getTime() > X_MEDIA_REUSE_MARGIN_MS
  );
};
