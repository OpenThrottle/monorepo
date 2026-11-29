import { describe, expect, it } from 'vitest';

import { parseSocialPost, serializeSocialPost } from '../parseSocialPost.ts';

const parse = (extra: Record<string, unknown>, base = {}) => {
  return parseSocialPost(
    JSON.stringify([
      { kind: 'single', postOn: '2026-11-30', text: 'hi', ...base, ...extra },
    ]),
  );
};

const errorPath = (result: ReturnType<typeof parse>): string | undefined => {
  if (result.ok || result.error.kind !== 'invalid-shape') {
    return undefined;
  }

  return result.error.path;
};

describe('media parsing', () => {
  describe('legacy string', () => {
    it('reads as a manual spec', () => {
      const result = parse({ media: 'docs/assets/demo.gif' });

      expect(result.ok && result.value.media).toEqual({
        kind: 'manual',
        note: 'docs/assets/demo.gif',
      });
    });

    it('rejects a blank string', () => {
      expect(errorPath(parse({ media: '  ' }))).toBe('media');
    });
  });

  describe('manual', () => {
    it('parses an object form', () => {
      const result = parse({ media: { kind: 'manual', note: 'a gif' } });

      expect(result.ok && result.value.media).toEqual({
        kind: 'manual',
        note: 'a gif',
      });
    });
  });

  describe('screenshot', () => {
    it('parses a flow still', () => {
      const media = {
        alt: 'The board',
        capture: { beat: 2, flowId: 'plans', kind: 'flow' },
        kind: 'screenshot',
        tweetIndex: 0,
      };

      expect(parse({ media }).ok && parse({ media })).toMatchObject({
        value: { media },
      });
    });

    it('parses a surface still', () => {
      const media = {
        alt: 'Plans',
        capture: { demoState: 'seeded', kind: 'surface', path: '/plans' },
        kind: 'screenshot',
        tweetIndex: 0,
      };
      const result = parse({ media });

      expect(result.ok && result.value.media).toEqual(media);
    });

    it('requires alt text', () => {
      const media = {
        capture: { beat: 0, flowId: 'f', kind: 'flow' },
        kind: 'screenshot',
        tweetIndex: 0,
      };

      expect(errorPath(parse({ media }))).toBe('media.alt');
    });

    it('accepts 1000 characters of alt and rejects 1001', () => {
      const make = (alt: string) => {
        return {
          alt,
          capture: { beat: 0, flowId: 'f', kind: 'flow' },
          kind: 'screenshot',
          tweetIndex: 0,
        };
      };

      expect(parse({ media: make('a'.repeat(1000)) }).ok).toBe(true);
      expect(errorPath(parse({ media: make('a'.repeat(1001)) }))).toBe(
        'media.alt',
      );
    });

    it('rejects a surface path without a leading slash', () => {
      const media = {
        alt: 'x',
        capture: { demoState: 's', kind: 'surface', path: 'plans' },
        kind: 'screenshot',
        tweetIndex: 0,
      };

      expect(errorPath(parse({ media }))).toBe('media.capture.path');
    });
  });

  describe('clip', () => {
    const clip = {
      alt: 'A run',
      flowId: 'run',
      fromBeat: 1,
      kind: 'clip',
      maxSeconds: 12,
      toBeat: 3,
      tweetIndex: 0,
    };

    it('parses a clip', () => {
      const result = parse({ media: clip });

      expect(result.ok && result.value.media).toEqual(clip);
    });

    it('defaults maxSeconds to 30', () => {
      const { maxSeconds: _omit, ...rest } = clip;
      const result = parse({ media: rest });

      expect(result.ok && result.value.media).toMatchObject({
        maxSeconds: 30,
      });
    });

    it('enforces the 5 to 30 second bounds', () => {
      expect(parse({ media: { ...clip, maxSeconds: 5 } }).ok).toBe(true);
      expect(parse({ media: { ...clip, maxSeconds: 30 } }).ok).toBe(true);
      expect(errorPath(parse({ media: { ...clip, maxSeconds: 4 } }))).toBe(
        'media.maxSeconds',
      );
      expect(errorPath(parse({ media: { ...clip, maxSeconds: 31 } }))).toBe(
        'media.maxSeconds',
      );
    });

    it('rejects a reversed beat range', () => {
      const media = { ...clip, fromBeat: 4, toBeat: 2 };

      expect(errorPath(parse({ media }))).toBe('media.toBeat');
    });
  });

  describe('tweetIndex', () => {
    const still = (tweetIndex: number) => {
      return {
        alt: 'x',
        capture: { beat: 0, flowId: 'f', kind: 'flow' },
        kind: 'screenshot',
        tweetIndex,
      };
    };

    it('must be 0 on a single post', () => {
      expect(parse({ media: still(0) }).ok).toBe(true);
      expect(errorPath(parse({ media: still(1) }))).toBe('media.tweetIndex');
    });

    it('must be below tweets.length on a thread', () => {
      const thread = { kind: 'thread', text: undefined, tweets: ['a', 'b'] };

      expect(parse({ media: still(1) }, thread).ok).toBe(true);
      expect(errorPath(parse({ media: still(2) }, thread))).toBe(
        'media.tweetIndex',
      );
    });
  });

  describe('poll', () => {
    const poll = {
      durationMinutes: 1440,
      kind: 'poll',
      options: ['a', 'b'],
    };

    it('rejects a rendered media spec', () => {
      const media = {
        alt: 'x',
        capture: { beat: 0, flowId: 'f', kind: 'flow' },
        kind: 'screenshot',
        tweetIndex: 0,
      };

      expect(errorPath(parse({ media }, poll))).toBe('media');
    });

    it('still accepts a manual note', () => {
      expect(parse({ media: 'post by hand' }, poll).ok).toBe(true);
    });
  });

  describe('unknown kind', () => {
    it('is rejected', () => {
      expect(errorPath(parse({ media: { kind: 'gif' } }))).toBe('media.kind');
    });
  });

  describe('mediaAsset and uploadedMedia', () => {
    const mediaAsset = {
      durationSeconds: 8,
      height: 720,
      path: '/tmp/x.mp4',
      renderedAt: '2026-11-28T10:00:00.000Z',
      scan: { errors: 0, ok: true, warnings: 1 },
      sha256: 'abc',
      specHash: 'def',
      width: 1280,
    };
    const uploadedMedia = {
      expiresAt: '2026-11-29T10:00:00.000Z',
      mediaId: '123',
      specHash: 'def',
    };

    it('round-trips through serializeSocialPost', () => {
      const first = parse({ mediaAsset, uploadedMedia });

      if (!first.ok) {
        throw new Error('expected parse to succeed');
      }

      const second = parseSocialPost(serializeSocialPost(first.value));

      expect(second).toEqual(first);
      expect(first.value.mediaAsset).toEqual(mediaAsset);
      expect(first.value.uploadedMedia).toEqual(uploadedMedia);
    });

    it('rejects a malformed scan', () => {
      const bad = { ...mediaAsset, scan: { ok: true } };

      expect(errorPath(parse({ mediaAsset: bad }))).toBe(
        'mediaAsset.scan.errors',
      );
    });

    it('rejects an upload without an ISO expiry', () => {
      const bad = { ...uploadedMedia, expiresAt: 'soon' };

      expect(errorPath(parse({ uploadedMedia: bad }))).toBe(
        'uploadedMedia.expiresAt',
      );
    });
  });
});
