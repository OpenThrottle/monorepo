// @vitest-environment node
import { createHash } from 'node:crypto';

import type {
  MediaAsset,
  MediaSpec,
  Result,
  SocialPost,
} from '@openthrottle/openthrottle-social';
import { describe, expect, test, vi } from 'vitest';

import {
  buildSocialPostReview,
  loadSocialPostReview,
} from '~/routing/plans/utils/social-post-review.server';

const BYTES = Uint8Array.from([1, 2, 3]);
const SHA = createHash('sha256').update(BYTES).digest('hex');
const HASH = 'ef56'.repeat(16);

const SCREENSHOT: MediaSpec = {
  alt: 'The developer app',
  capture: { demoState: 'plans', kind: 'surface', path: '/plans' },
  kind: 'screenshot',
  tweetIndex: 0,
};

const ASSET: MediaAsset = {
  durationSeconds: undefined,
  height: 10,
  path: `~/.openthrottle/social-media/${HASH}.png`,
  renderedAt: '2026-12-01T00:00:00Z',
  scan: { errors: 0, ok: true, warnings: 0 },
  sha256: SHA,
  specHash: HASH,
  width: 10,
};

const POST: SocialPost = {
  firstReply: undefined,
  kind: 'single',
  media: SCREENSHOT,
  mediaAsset: ASSET,
  metrics: undefined,
  postOn: '2026-12-22',
  postedTweetIds: [],
  text: 'Hello',
  uploadedMedia: undefined,
};

const fresh = (): Promise<Result<string, string>> => {
  return Promise.resolve({ ok: true, value: HASH });
};

const present = (): Promise<Result<Uint8Array<ArrayBuffer>, string>> => {
  return Promise.resolve({ ok: true, value: new Uint8Array(BYTES) });
};

const build = (
  post: SocialPost,
  overrides: Partial<Parameters<typeof buildSocialPostReview>[0]> = {},
) => {
  return buildSocialPostReview({
    assetExists: () => Promise.resolve(true),
    computeSpecHash: fresh,
    post,
    readFile: present,
    ...overrides,
  });
};

const rendered = async (
  ...args: Parameters<typeof build>
): Promise<
  Extract<Awaited<ReturnType<typeof build>>['media'], { kind: 'rendered' }>
> => {
  const review = await build(...args);

  if (review.media.kind !== 'rendered') {
    throw new Error('expected rendered media');
  }

  return review.media;
};

describe('buildSocialPostReview', () => {
  describe('with a current, intact asset', () => {
    test('has no blocker and serves it through the resource route', async () => {
      const media = await rendered(POST);

      expect(media.blocker).toBeUndefined();
      expect(media.freshnessUnknown).toBe(false);
      expect(media.src).toBe(`/resources/social-media/${HASH}.png`);
      expect(media.scan).toEqual(ASSET.scan);
    });
  });

  describe('with a thread', () => {
    test('lists every tweet and carries the media tweet index', async () => {
      const review = await build({
        firstReply: undefined,
        kind: 'thread',
        media: { ...SCREENSHOT, tweetIndex: 1 },
        mediaAsset: ASSET,
        metrics: undefined,
        postOn: '2026-12-22',
        postedTweetIds: [],
        tweets: ['one', 'two'],
        uploadedMedia: undefined,
      });
      const media = await rendered({
        ...POST,
        media: { ...SCREENSHOT, tweetIndex: 1 },
      });

      expect(review.tweets).toEqual(['one', 'two']);
      expect(media.tweetIndex).toBe(1);
    });
  });

  describe('when the asset is not on this machine', () => {
    test('leaves src undefined and blocks on the missing file', async () => {
      const media = await rendered(POST, {
        assetExists: () => Promise.resolve(false),
        readFile: () => Promise.resolve({ error: 'ENOENT', ok: false }),
      });

      expect(media.src).toBeUndefined();
      expect(media.blocker?.reason).toBe('file-missing');
    });
  });

  describe('when the task has no mediaAsset', () => {
    test('blocks on missing', async () => {
      const media = await rendered({ ...POST, mediaAsset: undefined });

      expect(media.blocker?.reason).toBe('missing');
      expect(media.src).toBeUndefined();
    });
  });

  describe('when the sha256 differs', () => {
    test('blocks on sha-mismatch', async () => {
      const media = await rendered({
        ...POST,
        mediaAsset: { ...ASSET, sha256: '0'.repeat(64) },
      });

      expect(media.blocker?.reason).toBe('sha-mismatch');
    });
  });

  describe('when the scan failed', () => {
    test('blocks on scan-failed', async () => {
      const media = await rendered({
        ...POST,
        mediaAsset: { ...ASSET, scan: { errors: 1, ok: false, warnings: 0 } },
      });

      expect(media.blocker?.reason).toBe('scan-failed');
    });
  });

  describe('when the spec hash moved on', () => {
    test('blocks on stale', async () => {
      const media = await rendered(POST, {
        computeSpecHash: () =>
          Promise.resolve({ ok: true, value: '9'.repeat(64) }),
      });

      expect(media.blocker?.reason).toBe('stale');
      expect(media.freshnessUnknown).toBe(false);
    });
  });

  describe('when the spec hash cannot be computed', () => {
    test('reports unknown freshness rather than stale', async () => {
      const media = await rendered(POST, {
        computeSpecHash: () => Promise.resolve({ error: 'no git', ok: false }),
      });

      expect(media.freshnessUnknown).toBe(true);
      expect(media.blocker).toBeUndefined();
    });
  });

  describe('with a manual media spec', () => {
    test('carries its note and nothing to check', async () => {
      const readFile = vi.fn(present);
      const review = await build(
        {
          ...POST,
          media: { kind: 'manual', note: 'by hand' },
          mediaAsset: undefined,
        },
        { readFile },
      );

      expect(review.media).toEqual({ kind: 'manual', note: 'by hand' });
      expect(readFile).not.toHaveBeenCalled();
    });
  });

  describe('without media', () => {
    test('has none', async () => {
      const review = await build({ ...POST, media: undefined });

      expect(review.media).toEqual({ kind: 'none' });
    });
  });
});

describe('loadSocialPostReview', () => {
  const task = { requirementsJson: '[]' };

  test('is null for a plan without the social tag', async () => {
    const plan = {
      tags: [
        {
          confidence: null,
          dimension: 'topic',
          id: '1',
          source: 'user',
          tag: 'other',
        },
      ],
    };

    expect(await loadSocialPostReview(task, plan)).toBeNull();
  });

  test('is null without a plan', async () => {
    expect(await loadSocialPostReview(task, null)).toBeNull();
  });

  test('is null for an unparseable payload on a social plan', async () => {
    const plan = {
      tags: [
        {
          confidence: null,
          dimension: 'topic',
          id: '1',
          source: 'user',
          tag: 'social',
        },
      ],
    };

    expect(await loadSocialPostReview(task, plan)).toBeNull();
  });
});
