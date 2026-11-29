import { describe, expect, it, vi } from 'vitest';

import type { XMediaOptions } from '../createXClient.ts';
import { createXClient } from '../createXClient.ts';
import type { FetchLike } from '../x-oauth.ts';

const token = vi.fn(async () => {
  return { ok: true as const, value: 'access-1' };
});

describe('createXClient', () => {
  describe('createTweet', () => {
    it('sends text, the reply target and the poll in X’s field names', async () => {
      const fetch = vi.fn<FetchLike>(async () => {
        return new Response(
          JSON.stringify({ data: { id: '42', text: 'hi' } }),
          {
            status: 201,
          },
        );
      });
      const client = createXClient({ fetch, getAccessToken: token });

      const result = await client.createTweet({
        mediaIds: undefined,
        poll: { durationMinutes: 60, options: ['a', 'b'] },
        replyToId: '41',
        text: 'hi',
      });

      expect(result).toEqual({ ok: true, value: { id: '42' } });
      expect(fetch.mock.calls[0]?.[0]).toBe('https://api.x.com/2/tweets');
      expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({
        poll: { duration_minutes: 60, options: ['a', 'b'] },
        reply: { in_reply_to_tweet_id: '41' },
        text: 'hi',
      });
      expect(
        new Headers(fetch.mock.calls[0]?.[1].headers).get('Authorization'),
      ).toBe('Bearer access-1');
    });

    it('omits reply and poll for a plain tweet', async () => {
      const fetch = vi.fn<FetchLike>(async () => {
        return new Response(JSON.stringify({ data: { id: '1' } }));
      });
      const client = createXClient({ fetch, getAccessToken: token });

      await client.createTweet({
        mediaIds: undefined,
        poll: undefined,
        replyToId: undefined,
        text: 'plain',
      });

      expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({
        text: 'plain',
      });
    });

    it.each([
      [401, 'auth'],
      [402, 'credits'],
      [403, 'forbidden'],
      [429, 'rate-limit'],
      [503, 'http'],
    ])('maps HTTP %i to %s', async (status, kind) => {
      const fetch = vi.fn<FetchLike>(async () => {
        return new Response('{"title":"nope"}', { status });
      });
      const client = createXClient({ fetch, getAccessToken: token });

      const result = await client.createTweet({
        mediaIds: undefined,
        poll: undefined,
        replyToId: undefined,
        text: 'x',
      });

      expect(!result.ok && result.error.kind).toBe(kind);
    });

    it('reports a token failure without calling X', async () => {
      const fetch = vi.fn<FetchLike>();
      const client = createXClient({
        fetch,
        getAccessToken: async () => {
          return {
            error: { kind: 'missing-config', message: 'no refresh token' },
            ok: false,
          };
        },
      });

      const result = await client.createTweet({
        mediaIds: undefined,
        poll: undefined,
        replyToId: undefined,
        text: 'x',
      });

      expect(!result.ok && result.error.kind).toBe('token');
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('getTweetMetrics', () => {
    it('asks for both metric sets in one call and reads the owner-only impressions', async () => {
      const fetch = vi.fn<FetchLike>(async () => {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 't1',
                non_public_metrics: { impression_count: 900 },
                public_metrics: {
                  bookmark_count: 1,
                  impression_count: 850,
                  like_count: 5,
                  quote_count: 0,
                  reply_count: 2,
                  retweet_count: 3,
                },
              },
            ],
          }),
        );
      });
      const client = createXClient({ fetch, getAccessToken: token });

      const result = await client.getTweetMetrics(['t1', 't2']);

      const url = new URL(String(fetch.mock.calls[0]?.[0]));
      expect(url.pathname).toBe('/2/tweets');
      expect(url.searchParams.get('ids')).toBe('t1,t2');
      expect(url.searchParams.get('tweet.fields')).toBe(
        'public_metrics,non_public_metrics',
      );
      expect(result).toEqual({
        ok: true,
        value: [
          {
            bookmarkCount: 1,
            id: 't1',
            impressionCount: 900,
            likeCount: 5,
            quoteCount: 0,
            replyCount: 2,
            retweetCount: 3,
          },
        ],
      });
    });
  });
  describe('createTweet with media', () => {
    it('attaches media ids as media.media_ids', async () => {
      const fetch = vi.fn<FetchLike>(async () => {
        return new Response(JSON.stringify({ data: { id: '1' } }));
      });
      const client = createXClient({ fetch, getAccessToken: token });

      await client.createTweet({
        mediaIds: ['m1'],
        poll: undefined,
        replyToId: undefined,
        text: 'look',
      });

      expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({
        media: { media_ids: ['m1'] },
        text: 'look',
      });
    });
  });

  describe('media upload', () => {
    const json = (body: unknown, status = 200): Response => {
      return new Response(JSON.stringify(body), { status });
    };
    const bytes = (length: number): Uint8Array<ArrayBuffer> => {
      return new Uint8Array(length).fill(7);
    };
    const makeSleep = () => {
      return vi.fn(async (): Promise<void> => undefined);
    };

    it('uploads an image in one multipart request', async () => {
      const fetch = vi.fn<FetchLike>(async () => {
        return json({ data: { expires_after_secs: 86_400, id: 'm1' } });
      });
      const client = createXClient({ fetch, getAccessToken: token });

      const result = await client.uploadMedia({
        bytes: bytes(10),
        kind: 'image',
        mimeType: 'image/png',
      });

      expect(result).toEqual({
        ok: true,
        value: { expiresAfterSecs: 86_400, id: 'm1' },
      });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch.mock.calls[0]?.[0]).toBe('https://api.x.com/2/media/upload');

      const form = fetch.mock.calls[0]?.[1].body;

      expect(form).toBeInstanceOf(FormData);
      expect(form instanceof FormData && form.get('media_category')).toBe(
        'tweet_image',
      );
      expect(
        new Headers(fetch.mock.calls[0]?.[1].headers).get('Content-Type'),
      ).toBeNull();
    });

    it('uploads a video: initialize, sequential appends of at most 5 MB, finalize', async () => {
      const fetch = vi.fn<FetchLike>(async (url) => {
        if (url.endsWith('/initialize')) {
          return json({ data: { expires_after_secs: 3600, id: 'v1' } });
        }

        if (url.endsWith('/append')) {
          return new Response(null, { status: 204 });
        }

        return json({ data: { id: 'v1' } });
      });
      const client = createXClient({ fetch, getAccessToken: token });
      const total = 5 * 1024 * 1024 * 2 + 10;

      const result = await client.uploadMedia({
        bytes: bytes(total),
        kind: 'video',
        mimeType: 'video/mp4',
      });

      expect(result).toEqual({
        ok: true,
        value: { expiresAfterSecs: 3600, id: 'v1' },
      });
      expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        'https://api.x.com/2/media/upload/initialize',
        'https://api.x.com/2/media/upload/v1/append',
        'https://api.x.com/2/media/upload/v1/append',
        'https://api.x.com/2/media/upload/v1/append',
        'https://api.x.com/2/media/upload/v1/finalize',
      ]);
      expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({
        media_category: 'tweet_video',
        media_type: 'video/mp4',
        total_bytes: total,
      });

      const indexes = fetch.mock.calls.slice(1, 4).map(([, init]) => {
        return init.body instanceof FormData
          ? init.body.get('segment_index')
          : undefined;
      });

      expect(indexes).toEqual(['0', '1', '2']);
    });

    it('polls STATUS, waiting what X asks, until processing succeeds', async () => {
      const statuses = [
        { check_after_secs: 3, state: 'in_progress' },
        { state: 'succeeded' },
      ];
      const fetch = vi.fn<FetchLike>(async (url) => {
        if (url.includes('command=STATUS')) {
          return json({ data: { processing_info: statuses.shift() } });
        }

        if (url.endsWith('/initialize')) {
          return json({ data: { id: 'v1' } });
        }

        if (url.endsWith('/append')) {
          return new Response(null, { status: 204 });
        }

        return json({
          data: { processing_info: { check_after_secs: 2, state: 'pending' } },
        });
      });
      const sleep = makeSleep();
      const options: XMediaOptions = { maxProcessingWaitMs: 120_000, sleep };
      const client = createXClient({ fetch, getAccessToken: token }, options);

      const result = await client.uploadMedia({
        bytes: bytes(4),
        kind: 'video',
        mimeType: 'video/mp4',
      });

      expect(result.ok).toBe(true);
      expect(sleep.mock.calls).toEqual([[2000], [3000]]);
      expect(String(fetch.mock.calls.at(-1)?.[0])).toBe(
        'https://api.x.com/2/media/upload?command=STATUS&media_id=v1',
      );
    });

    it('gives up once the waits would pass the bound', async () => {
      const fetch = vi.fn<FetchLike>(async (url) => {
        if (url.endsWith('/initialize')) {
          return json({ data: { id: 'v1' } });
        }

        if (url.endsWith('/append')) {
          return new Response(null, { status: 204 });
        }

        return json({
          data: {
            processing_info: { check_after_secs: 40, state: 'in_progress' },
          },
        });
      });
      const sleep = makeSleep();
      const client = createXClient(
        { fetch, getAccessToken: token },
        { maxProcessingWaitMs: 100_000, sleep },
      );

      const result = await client.uploadMedia({
        bytes: bytes(4),
        kind: 'video',
        mimeType: 'video/mp4',
      });

      expect(result.ok).toBe(false);
      expect(!result.ok && result.error.kind).toBe('invalid-response');
      // Two 40s waits fit in 100s, a third would not: 3 requests after finalize is too many.
      expect(sleep).toHaveBeenCalledTimes(2);
    });

    it('fails when X reports processing failed', async () => {
      const fetch = vi.fn<FetchLike>(async (url) => {
        if (url.endsWith('/initialize')) {
          return json({ data: { id: 'v1' } });
        }

        if (url.endsWith('/append')) {
          return new Response(null, { status: 204 });
        }

        return json({
          data: {
            processing_info: {
              error: { message: 'bad codec' },
              state: 'failed',
            },
          },
        });
      });
      const client = createXClient(
        { fetch, getAccessToken: token },
        { maxProcessingWaitMs: 1000, sleep: makeSleep() },
      );

      const result = await client.uploadMedia({
        bytes: bytes(4),
        kind: 'video',
        mimeType: 'video/mp4',
      });

      expect(!result.ok && result.error.message).toContain('bad codec');
    });

    it.each([
      [401, 'auth'],
      [403, 'forbidden'],
      [429, 'rate-limit'],
      [500, 'http'],
    ])('maps an upload %i to %s', async (status, kind) => {
      const fetch = vi.fn<FetchLike>(async () => json({ title: 'no' }, status));
      const client = createXClient({ fetch, getAccessToken: token });

      const result = await client.uploadMedia({
        bytes: bytes(4),
        kind: 'image',
        mimeType: 'image/png',
      });

      expect(!result.ok && result.error.kind).toBe(kind);
    });

    it('stops appending at the first failed segment', async () => {
      const fetch = vi.fn<FetchLike>(async (url) => {
        if (url.endsWith('/initialize')) {
          return json({ data: { id: 'v1' } });
        }

        return json({ title: 'down' }, 503);
      });
      const client = createXClient({ fetch, getAccessToken: token });

      const result = await client.uploadMedia({
        bytes: bytes(5 * 1024 * 1024 + 1),
        kind: 'video',
        mimeType: 'video/mp4',
      });

      expect(result.ok).toBe(false);
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('sets alt text through /media/metadata', async () => {
      const fetch = vi.fn<FetchLike>(async () => json({ data: {} }));
      const client = createXClient({ fetch, getAccessToken: token });

      const result = await client.setMediaAltText('m1', 'A dashboard');

      expect(result).toEqual({ ok: true, value: undefined });
      expect(fetch.mock.calls[0]?.[0]).toBe(
        'https://api.x.com/2/media/metadata',
      );
      expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({
        id: 'm1',
        metadata: { alt_text: { text: 'A dashboard' } },
      });
    });
  });
});
