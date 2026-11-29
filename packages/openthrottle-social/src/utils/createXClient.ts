import { isRecord, sleep, toErrorMessage } from '@openthrottle/nodejs-utils';

import {
  X_API_BASE_URL,
  X_MEDIA_CHUNK_BYTES,
  X_MEDIA_DEFAULT_CHECK_AFTER_SECS,
  X_MEDIA_MAX_PROCESSING_WAIT_MS,
} from '../config/x-api.ts';
import type { Result } from '../types/social-post.ts';
import type { XTokenClientError } from './createXTokenClient.ts';
import type { FetchLike } from './x-oauth.ts';

/** @description One tweet to send. */
export interface XTweetRequest {
  /** @description Ids from a media upload to attach; `undefined` for a text-only tweet. */
  readonly mediaIds: readonly string[] | undefined;
  readonly poll:
    | { readonly durationMinutes: number; readonly options: readonly string[] }
    | undefined;
  readonly replyToId: string | undefined;
  readonly text: string;
}

/**
 * @description Why X refused a call. The kinds are the `BLOCKED` reasons the runbook explains:
 * `credits` (402: the pay-per-use balance ran out), `auth` (401, or the token refresh failed),
 * `rate-limit` (429), `forbidden` (403: often a duplicate post), anything else `http`.
 * @public
 */
export type XApiError =
  | {
      readonly kind: 'auth' | 'credits' | 'forbidden' | 'http' | 'rate-limit';
      readonly message: string;
      readonly status: number;
    }
  | { readonly kind: 'invalid-response'; readonly message: string }
  | { readonly kind: 'network'; readonly message: string }
  | {
      readonly kind: 'token';
      readonly message: string;
      readonly tokenError: XTokenClientError['kind'];
    };

/** @description One asset to upload: a still goes in one request, a clip in chunks. */
export interface XMediaUploadRequest {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly kind: 'image' | 'video';
  readonly mimeType: string;
}

/** @description An uploaded, processed media item. */
export interface XMediaUpload {
  /** @description Seconds X says the id stays attachable; 0 when X did not say. */
  readonly expiresAfterSecs: number;
  readonly id: string;
}

/** @description The knobs of a media upload; the defaults are for real use. */
export interface XMediaOptions {
  /** @description Total time to wait on X processing a clip, in milliseconds. */
  readonly maxProcessingWaitMs: number;
  readonly sleep: (ms: number) => Promise<void>;
}

/** @description The X API calls the social scripts make. */
export interface XClient {
  readonly createTweet: (
    tweet: XTweetRequest,
  ) => Promise<Result<{ readonly id: string }, XApiError>>;
  readonly getTweetMetrics: (
    ids: readonly string[],
  ) => Promise<Result<readonly XTweetMetrics[], XApiError>>;
  /** @description Sets the alt text of an uploaded media item (1000 characters or less). */
  readonly setMediaAltText: (
    mediaId: string,
    text: string,
  ) => Promise<Result<undefined, XApiError>>;
  /**
   * @description Uploads media: simple for an image, init/append/finalize for a video, then waits
   * (bounded) for X to finish processing it.
   */
  readonly uploadMedia: (
    request: XMediaUploadRequest,
  ) => Promise<Result<XMediaUpload, XApiError>>;
}

/** @description A posted tweet's counts, as `GET /2/tweets` reports them for the owner. */
export interface XTweetMetrics {
  readonly bookmarkCount: number;
  readonly id: string;
  readonly impressionCount: number;
  readonly likeCount: number;
  readonly quoteCount: number;
  readonly replyCount: number;
  readonly retweetCount: number;
}

const kindForStatus = (
  status: number,
): 'auth' | 'credits' | 'forbidden' | 'http' | 'rate-limit' => {
  if (status === 401) {
    return 'auth';
  }

  if (status === 402) {
    return 'credits';
  }

  if (status === 403) {
    return 'forbidden';
  }

  return status === 429 ? 'rate-limit' : 'http';
};

const count = (
  record: Readonly<Record<string, unknown>> | undefined,
  key: string,
): number => {
  const value = record?.[key];

  return typeof value === 'number' ? value : 0;
};

const readMetrics = (row: unknown): XTweetMetrics | undefined => {
  if (!isRecord(row) || typeof row['id'] !== 'string') {
    return undefined;
  }

  const publicMetrics = isRecord(row['public_metrics'])
    ? row['public_metrics']
    : undefined;
  const privateMetrics = isRecord(row['non_public_metrics'])
    ? row['non_public_metrics']
    : undefined;

  return {
    bookmarkCount: count(publicMetrics, 'bookmark_count'),
    id: row['id'],
    impressionCount:
      count(privateMetrics, 'impression_count') ||
      count(publicMetrics, 'impression_count'),
    likeCount: count(publicMetrics, 'like_count'),
    quoteCount: count(publicMetrics, 'quote_count'),
    replyCount: count(publicMetrics, 'reply_count'),
    retweetCount: count(publicMetrics, 'retweet_count'),
  };
};

const DEFAULT_MEDIA_OPTIONS: XMediaOptions = {
  maxProcessingWaitMs: X_MEDIA_MAX_PROCESSING_WAIT_MS,
  sleep,
};

type XRequestBody = FormData | string | undefined;

type ProcessingInfo =
  | { readonly state: 'failed'; readonly message: string }
  | { readonly state: 'pending'; readonly checkAfterSecs: number };

const invalid = (message: string): Result<never, XApiError> => {
  return { error: { kind: 'invalid-response', message }, ok: false };
};

const readData = (value: unknown): Readonly<Record<string, unknown>> => {
  const data = isRecord(value) ? value['data'] : undefined;

  return isRecord(data) ? data : {};
};

/** @description What the `processing_info` of an upload says: `undefined` when it is done. */
const readProcessing = (
  data: Readonly<Record<string, unknown>>,
): ProcessingInfo | undefined => {
  const info = data['processing_info'];

  if (!isRecord(info)) {
    return undefined;
  }

  if (info['state'] === 'failed') {
    const error = isRecord(info['error']) ? info['error'] : {};
    const message = error['message'];

    return {
      message: typeof message === 'string' ? message : 'no reason given',
      state: 'failed',
    };
  }

  if (info['state'] === 'pending' || info['state'] === 'in_progress') {
    const after = info['check_after_secs'];

    const isUsable = typeof after === 'number' && after > 0;

    return {
      checkAfterSecs: isUsable ? after : X_MEDIA_DEFAULT_CHECK_AFTER_SECS,
      state: 'pending',
    };
  }

  return undefined;
};

/**
 * @description An {@link XClient} over the X API v2 with a user access token. The token is asked
 * for lazily, on the first real call, so a dry run never refreshes (and so never rotates) it.
 * @public
 */
export const createXClient = (
  options: {
    readonly fetch: FetchLike;
    readonly getAccessToken: () => Promise<Result<string, XTokenClientError>>;
  },
  media: XMediaOptions = DEFAULT_MEDIA_OPTIONS,
): XClient => {
  const call = async (
    path: string,
    init: {
      readonly body: XRequestBody;
      /** @description A success with no body (an append) reads as `{}` instead of a bad response. */
      readonly emptyOk: boolean;
      readonly method: 'GET' | 'POST';
    },
  ): Promise<Result<unknown, XApiError>> => {
    const token = await options.getAccessToken();

    if (!token.ok) {
      return {
        error: {
          kind: 'token',
          message: token.error.message,
          tokenError: token.error.kind,
        },
        ok: false,
      };
    }

    let response: Response;

    try {
      response = await options.fetch(`${X_API_BASE_URL}${path}`, {
        ...(init.body === undefined ? {} : { body: init.body }),
        // A multipart body gets its boundary header from fetch, so only JSON sets a type.
        headers: {
          Authorization: `Bearer ${token.value}`,
          ...(init.body instanceof FormData
            ? {}
            : { 'Content-Type': 'application/json' }),
        },
        method: init.method,
      });
    } catch (error) {
      return {
        error: { kind: 'network', message: toErrorMessage(error) },
        ok: false,
      };
    }

    const text = await response.text();

    if (!response.ok) {
      return {
        error: {
          kind: kindForStatus(response.status),
          message: text.slice(0, 500),
          status: response.status,
        },
        ok: false,
      };
    }

    if (init.emptyOk && text.trim() === '') {
      return { ok: true, value: {} };
    }

    try {
      return { ok: true, value: JSON.parse(text) };
    } catch {
      return {
        error: { kind: 'invalid-response', message: 'X answered with no JSON' },
        ok: false,
      };
    }
  };

  interface Created {
    readonly expiresAfterSecs: number;
    readonly id: string;
    readonly info: ProcessingInfo | undefined;
  }

  const readCreated = (value: unknown): Result<Created, XApiError> => {
    const data = readData(value);
    const { expires_after_secs: expires, id } = data;

    if (typeof id !== 'string' && typeof id !== 'number') {
      return invalid('X returned no media id');
    }

    return {
      ok: true,
      value: {
        expiresAfterSecs: typeof expires === 'number' ? expires : 0,
        id: String(id),
        info: readProcessing(data),
      },
    };
  };

  const toForm = (
    fields: Readonly<Record<string, string>>,
    bytes: Uint8Array<ArrayBuffer>,
    mimeType: string,
  ): FormData => {
    const form = new FormData();

    Object.entries(fields).forEach(([key, value]) => {
      form.append(key, value);
    });
    form.append('media', new Blob([bytes], { type: mimeType }));

    return form;
  };

  // Chunks go one after another, each only after the one before succeeded: X assembles them by
  // segment_index, and a failure should stop the upload at the first bad segment.
  const appendFrom = async (
    id: string,
    request: XMediaUploadRequest,
    index: number,
  ): Promise<Result<undefined, XApiError>> => {
    const start = index * X_MEDIA_CHUNK_BYTES;

    if (start >= request.bytes.byteLength) {
      return { ok: true, value: undefined };
    }

    const chunk = request.bytes.slice(start, start + X_MEDIA_CHUNK_BYTES);
    const appended = await call(`/media/upload/${id}/append`, {
      body: toForm({ segment_index: String(index) }, chunk, request.mimeType),
      emptyOk: true,
      method: 'POST',
    });

    return appended.ok ? appendFrom(id, request, index + 1) : appended;
  };

  const createUpload = async (
    request: XMediaUploadRequest,
  ): Promise<Result<Created, XApiError>> => {
    if (request.kind === 'image') {
      const simple = await call('/media/upload', {
        body: toForm(
          { media_category: 'tweet_image' },
          request.bytes,
          request.mimeType,
        ),
        emptyOk: false,
        method: 'POST',
      });

      return simple.ok ? readCreated(simple.value) : simple;
    }

    const init = await call('/media/upload/initialize', {
      body: JSON.stringify({
        media_category: 'tweet_video',
        media_type: request.mimeType,
        total_bytes: request.bytes.byteLength,
      }),
      emptyOk: false,
      method: 'POST',
    });

    if (!init.ok) {
      return init;
    }

    const started = readCreated(init.value);

    if (!started.ok) {
      return started;
    }

    const appended = await appendFrom(started.value.id, request, 0);

    if (!appended.ok) {
      return appended;
    }

    const finalized = await call(`/media/upload/${started.value.id}/finalize`, {
      body: undefined,
      emptyOk: true,
      method: 'POST',
    });

    if (!finalized.ok) {
      return finalized;
    }

    return {
      ok: true,
      value: {
        ...started.value,
        info: readProcessing(readData(finalized.value)),
      },
    };
  };

  // Polls STATUS, waiting what X asks between polls, and gives up once the waits add up to
  // `maxProcessingWaitMs`, so a stuck clip fails the run instead of hanging it.
  const waitForProcessing = async (
    id: string,
    info: ProcessingInfo | undefined,
    waitedMs: number,
  ): Promise<Result<undefined, XApiError>> => {
    if (info === undefined) {
      return { ok: true, value: undefined };
    }

    if (info.state === 'failed') {
      return invalid(`X could not process the media: ${info.message}`);
    }

    const waitMs = info.checkAfterSecs * 1000;

    if (waitedMs + waitMs > media.maxProcessingWaitMs) {
      return invalid(
        `X was still processing the media after ${waitedMs / 1000}s; gave up`,
      );
    }

    await media.sleep(waitMs);

    const status = await call(
      `/media/upload?${new URLSearchParams({ command: 'STATUS', media_id: id }).toString()}`,
      { body: undefined, emptyOk: false, method: 'GET' },
    );

    if (!status.ok) {
      return status;
    }

    return waitForProcessing(
      id,
      readProcessing(readData(status.value)),
      waitedMs + waitMs,
    );
  };

  return {
    createTweet: async (tweet) => {
      const reply = tweet.replyToId && {
        in_reply_to_tweet_id: tweet.replyToId,
      };
      const poll = tweet.poll && {
        duration_minutes: tweet.poll.durationMinutes,
        options: tweet.poll.options,
      };
      const attached =
        tweet.mediaIds !== undefined && tweet.mediaIds.length > 0;
      const mediaField = attached && { media_ids: tweet.mediaIds };
      const body = {
        media: mediaField || undefined,
        poll,
        reply,
        text: tweet.text,
      };
      const result = await call('/tweets', {
        body: JSON.stringify(body),
        emptyOk: false,
        method: 'POST',
      });

      if (!result.ok) {
        return result;
      }

      const data = isRecord(result.value) ? result.value['data'] : undefined;
      const id = isRecord(data) ? data['id'] : undefined;

      if (typeof id !== 'string') {
        const message = 'X returned no tweet id';

        return { error: { kind: 'invalid-response', message }, ok: false };
      }

      return { ok: true, value: { id } };
    },
    getTweetMetrics: async (ids) => {
      const query = new URLSearchParams({
        ids: ids.join(','),
        'tweet.fields': 'public_metrics,non_public_metrics',
      });
      const result = await call(`/tweets?${query.toString()}`, {
        body: undefined,
        emptyOk: false,
        method: 'GET',
      });

      if (!result.ok) {
        return result;
      }

      const rows = isRecord(result.value) ? result.value['data'] : undefined;
      const metrics = (Array.isArray(rows) ? rows : [])
        .map((row) => readMetrics(row))
        .filter((row): row is XTweetMetrics => row !== undefined);

      return { ok: true, value: metrics };
    },
    setMediaAltText: async (mediaId, text) => {
      const result = await call('/media/metadata', {
        body: JSON.stringify({
          id: mediaId,
          metadata: { alt_text: { text } },
        }),
        emptyOk: true,
        method: 'POST',
      });

      return result.ok ? { ok: true, value: undefined } : result;
    },
    uploadMedia: async (request) => {
      const created = await createUpload(request);

      if (!created.ok) {
        return created;
      }

      const settled = await waitForProcessing(
        created.value.id,
        created.value.info,
        0,
      );

      if (!settled.ok) {
        return settled;
      }

      return {
        ok: true,
        value: {
          expiresAfterSecs: created.value.expiresAfterSecs,
          id: created.value.id,
        },
      };
    },
  };
};
