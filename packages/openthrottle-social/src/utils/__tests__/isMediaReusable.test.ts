import { describe, expect, it } from 'vitest';

import { X_MEDIA_REUSE_MARGIN_MS } from '../../config/x-api.ts';
import type { UploadedMedia } from '../../types/social-post.ts';
import { isMediaReusable } from '../isMediaReusable.ts';

const NOW = new Date('2026-11-28T12:00:00.000Z');

const uploadedExpiringIn = (ms: number): UploadedMedia => {
  return {
    expiresAt: new Date(NOW.getTime() + ms).toISOString(),
    mediaId: '123',
    specHash: 'hash-1',
  };
};

describe('isMediaReusable', () => {
  describe('when nothing was uploaded', () => {
    it('is not reusable', () => {
      expect(isMediaReusable(undefined, 'hash-1', NOW)).toBe(false);
    });
  });

  describe('when the spec hash differs', () => {
    it('is not reusable', () => {
      const uploaded = uploadedExpiringIn(X_MEDIA_REUSE_MARGIN_MS * 10);

      expect(isMediaReusable(uploaded, 'hash-2', NOW)).toBe(false);
    });
  });

  describe('when the upload expires', () => {
    it('is reusable with more than the margin left', () => {
      const uploaded = uploadedExpiringIn(X_MEDIA_REUSE_MARGIN_MS + 1);

      expect(isMediaReusable(uploaded, 'hash-1', NOW)).toBe(true);
    });

    it('is not reusable with exactly the margin left', () => {
      const uploaded = uploadedExpiringIn(X_MEDIA_REUSE_MARGIN_MS);

      expect(isMediaReusable(uploaded, 'hash-1', NOW)).toBe(false);
    });

    it('is not reusable once expired', () => {
      const uploaded = uploadedExpiringIn(-1000);

      expect(isMediaReusable(uploaded, 'hash-1', NOW)).toBe(false);
    });
  });
});
