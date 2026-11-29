/**
 * @description What the task page shows a human who is about to approve a social post: the
 * parsed post, its media, and whether that media would pass the poster's hard gate. Plain data,
 * built on the server by `loadSocialPostReview` and rendered by the social-post components.
 */
import type {
  MediaCheckFailure,
  MediaScan,
} from '@openthrottle/openthrottle-social';

/** @description A screenshot or clip, with what the review needs to judge it. */
export interface RenderedSocialMedia {
  readonly alt: string;
  /** @description The first reason the poster would refuse it, or `undefined` when it would post. */
  readonly blocker: MediaCheckFailure | undefined;
  /** @description True when the current spec hash could not be computed, so staleness is unknown. */
  readonly freshnessUnknown: boolean;
  readonly kind: 'rendered';
  readonly mediaType: 'image' | 'video';
  readonly scan: MediaScan | undefined;
  /** @description The resource-route URL, or `undefined` when the file is not on this machine. */
  readonly src: string | undefined;
  readonly tweetIndex: number;
}

/** @description The media of a post, in the shapes a reviewer can meet. */
export type SocialMediaReview =
  | RenderedSocialMedia
  | { readonly kind: 'manual'; readonly note: string }
  | { readonly kind: 'none' };

/** @description A parsed social post, ready to render. */
export interface SocialPostReviewData {
  readonly media: SocialMediaReview;
  readonly pollOptions: readonly string[];
  readonly postOn: string;
  readonly tweets: readonly string[];
}
