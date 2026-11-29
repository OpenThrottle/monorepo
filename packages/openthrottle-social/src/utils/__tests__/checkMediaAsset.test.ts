import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import type {
  ClipMediaSpec,
  MediaAsset,
  Result,
  ScreenshotMediaSpec,
  SingleSocialPost,
  SocialPost,
} from '../../types/social-post.ts';
import { checkMediaAsset } from '../checkMediaAsset.ts';

const BYTES = new Uint8Array([1, 2, 3, 4]);
const SHA = createHash('sha256').update(BYTES).digest('hex');

const SCREENSHOT: ScreenshotMediaSpec = {
  alt: 'A page.',
  capture: { demoState: 'seeded', kind: 'surface', path: '/plans' },
  kind: 'screenshot',
  tweetIndex: 0,
};

const CLIP: ClipMediaSpec = {
  alt: 'A clip.',
  flowId: 'demo-flow',
  fromBeat: 0,
  kind: 'clip',
  maxSeconds: 30,
  toBeat: 1,
  tweetIndex: 0,
};

const asset = (overrides: Partial<MediaAsset> = {}): MediaAsset => {
  return {
    durationSeconds: undefined,
    height: 720,
    path: '/tmp/abc.png',
    renderedAt: '2026-11-28T00:00:00.000Z',
    scan: { errors: 0, ok: true, warnings: 0 },
    sha256: SHA,
    specHash: 'hash-1',
    width: 1280,
    ...overrides,
  };
};

const basePost = (mediaAsset: MediaAsset | undefined): SingleSocialPost => {
  return {
    firstReply: undefined,
    kind: 'single',
    media: undefined,
    mediaAsset,
    metrics: undefined,
    postOn: '2026-11-28',
    postedTweetIds: [],
    text: 'hello',
    uploadedMedia: undefined,
  };
};

const run = (options: {
  readonly file?: Result<Uint8Array<ArrayBuffer>, string>;
  readonly hash?: Result<string, string>;
  readonly post: SocialPost;
  readonly spec?: ClipMediaSpec | ScreenshotMediaSpec;
}) => {
  return checkMediaAsset({
    computeSpecHash: async () => {
      return options.hash ?? { ok: true, value: 'hash-1' };
    },
    post: options.post,
    readFile: async () => {
      return options.file ?? { ok: true, value: BYTES };
    },
    spec: options.spec ?? SCREENSHOT,
  });
};

describe('checkMediaAsset', () => {
  describe('when the post is a poll', () => {
    it('blocks with poll-with-media', async () => {
      const result = await run({
        post: {
          durationMinutes: 60,
          firstReply: undefined,
          kind: 'poll',
          media: undefined,
          mediaAsset: asset(),
          metrics: undefined,
          options: ['a', 'b'],
          postOn: '2026-11-28',
          postedTweetIds: [],
          text: 'vote',
          uploadedMedia: undefined,
        },
      });

      expect(result).toMatchObject({
        error: { reason: 'poll-with-media' },
        ok: false,
      });
    });
  });

  describe('when the task has no mediaAsset', () => {
    it('blocks with missing', async () => {
      const result = await run({ post: basePost(undefined) });

      expect(result).toMatchObject({ error: { reason: 'missing' }, ok: false });
    });
  });

  describe('when the file cannot be read', () => {
    it('blocks with file-missing and carries the read error', async () => {
      const result = await run({
        file: { error: 'ENOENT', ok: false },
        post: basePost(asset()),
      });

      expect(result).toMatchObject({
        error: { reason: 'file-missing' },
        ok: false,
      });
      expect(!result.ok && result.error.detail).toContain('ENOENT');
    });
  });

  describe('when the file hash differs from the recorded one', () => {
    it('blocks with sha-mismatch', async () => {
      const result = await run({
        post: basePost(asset({ sha256: 'deadbeef' })),
      });

      expect(result).toMatchObject({
        error: { reason: 'sha-mismatch' },
        ok: false,
      });
    });
  });

  describe('when the extension does not match the spec kind', () => {
    it('blocks an unknown extension', async () => {
      const result = await run({
        post: basePost(asset({ path: '/tmp/abc.gif' })),
      });

      expect(result).toMatchObject({
        error: { reason: 'unsupported-type' },
        ok: false,
      });
    });

    it('blocks a video file for a screenshot spec', async () => {
      const result = await run({
        post: basePost(asset({ path: '/tmp/abc.mp4' })),
      });

      expect(result).toMatchObject({
        error: { reason: 'unsupported-type' },
        ok: false,
      });
    });

    it('blocks an image file for a clip spec', async () => {
      const result = await run({
        post: basePost(asset()),
        spec: CLIP,
      });

      expect(result).toMatchObject({
        error: { detail: expect.stringContaining('.mp4') },
        ok: false,
      });
    });
  });

  describe('when the leak scan failed', () => {
    it('blocks with scan-failed', async () => {
      const result = await run({
        post: basePost(asset({ scan: { errors: 2, ok: false, warnings: 1 } })),
      });

      expect(result).toMatchObject({
        error: { reason: 'scan-failed' },
        ok: false,
      });
    });
  });

  describe('when the current spec hash cannot be computed', () => {
    it('blocks with stale', async () => {
      const result = await run({
        hash: { error: 'boom', ok: false },
        post: basePost(asset()),
      });

      expect(result).toMatchObject({ error: { reason: 'stale' }, ok: false });
      expect(!result.ok && result.error.detail).toContain('boom');
    });
  });

  describe('when the asset was rendered from another spec hash', () => {
    it('blocks with stale', async () => {
      const result = await run({
        hash: { ok: true, value: 'hash-2' },
        post: basePost(asset()),
      });

      expect(result).toMatchObject({ error: { reason: 'stale' }, ok: false });
      expect(!result.ok && result.error.detail).toContain('render it again');
    });
  });

  describe('when every check passes', () => {
    it('returns a simple-upload image for a screenshot', async () => {
      const result = await run({ post: basePost(asset()) });

      expect(result).toMatchObject({
        ok: true,
        value: {
          kind: 'image',
          mimeType: 'image/png',
          plan: { chunks: 1, mode: 'simple' },
        },
      });
    });

    it('accepts an uppercase .JPG extension', async () => {
      const result = await run({
        post: basePost(asset({ path: '/tmp/abc.JPG' })),
      });

      expect(result).toMatchObject({
        ok: true,
        value: { mimeType: 'image/jpeg' },
      });
    });

    it('returns a chunked video for a clip', async () => {
      const result = await run({
        post: basePost(asset({ path: '/tmp/abc.mp4' })),
        spec: CLIP,
      });

      expect(result).toMatchObject({
        ok: true,
        value: {
          kind: 'video',
          mimeType: 'video/mp4',
          plan: { chunks: 1, mode: 'chunked' },
        },
      });
    });
  });
});
