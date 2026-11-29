import { toErrorMessage } from '@openthrottle/nodejs-utils';

import { MEDIA_CATALOG } from '../data/media-catalog.ts';
import type { MediaCatalog } from '../types/media-catalog.ts';
import type { Result, SocialPost } from '../types/social-post.ts';
import { checkMediaAgainstCatalog } from './checkMediaAgainstCatalog.ts';
import { getWeightedTweetLength } from './getWeightedTweetLength.ts';
import { parseSocialPostValue } from './parseSocialPost.ts';

/** @description One line of the verdict on a batch of drafts. */
export interface DraftVerdict {
  readonly index: number;
  readonly line: string;
  readonly ok: boolean;
}

const MEDIA_CATALOG_HINT = `pick from the media catalog (pnpm run social:media-catalog)`;

/**
 * @description Drafts are stricter than the poster: media must be a screenshot or clip the catalog lists,
 * never free text for a human. (A poll with media is already refused by the parser.)
 */
const checkDraftMedia = (
  post: SocialPost,
  catalog: MediaCatalog,
): string | undefined => {
  if (post.media === undefined) {
    return undefined;
  }

  if (post.media.kind === 'manual') {
    return `media must be a screenshot or clip, not free text; ${MEDIA_CATALOG_HINT}`;
  }

  return checkMediaAgainstCatalog(post.media, catalog);
};

const describe = (
  value: unknown,
  index: number,
  catalog: MediaCatalog,
): DraftVerdict => {
  const parsed = parseSocialPostValue(value);

  if (!parsed.ok) {
    return {
      index,
      line: `draft ${index}: INVALID ${JSON.stringify(parsed.error)}`,
      ok: false,
    };
  }

  const post = parsed.value;
  const mediaProblem = checkDraftMedia(post, catalog);

  if (mediaProblem !== undefined) {
    return {
      index,
      line: `draft ${index}: INVALID media: ${mediaProblem}`,
      ok: false,
    };
  }

  const texts = post.kind === 'thread' ? post.tweets : [post.text];
  const lengths = texts.map((text) => getWeightedTweetLength(text)).join(',');

  return {
    index,
    line: `draft ${index}: ok ${post.kind} ${post.postOn} lengths=${lengths}`,
    ok: true,
  };
};

/**
 * @description Check a JSON array of draft payloads against the tweet-task contract, one verdict
 * per draft. A draft's `media` must name something in the media catalog. The refill job runs this
 * before it creates any task. Never throws.
 * @public
 */
export const validateDrafts = (
  json: string,
  catalog: MediaCatalog = MEDIA_CATALOG,
): Result<readonly DraftVerdict[], string> => {
  let decoded: unknown;

  try {
    decoded = JSON.parse(json);
  } catch (error) {
    return {
      error: `not JSON: ${toErrorMessage(error)}`,
      ok: false,
    };
  }

  if (!Array.isArray(decoded)) {
    return { error: 'expected a JSON array of draft payloads', ok: false };
  }

  return {
    ok: true,
    value: decoded.map((value, index) => describe(value, index, catalog)),
  };
};
