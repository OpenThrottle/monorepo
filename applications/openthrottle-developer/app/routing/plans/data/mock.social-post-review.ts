/**
 * @description Fixtures for the social-post review specs: a rendered still that would post, and
 * the manual and no-media shapes. Spread them to vary one field.
 */
import type {
  RenderedSocialMedia,
  SocialPostReviewData,
} from '~/routing/plans/types/social-post-review';

export const MOCK_RENDERED_IMAGE: RenderedSocialMedia = {
  alt: 'The plans dashboard with three plans running',
  blocker: undefined,
  freshnessUnknown: false,
  kind: 'rendered',
  mediaType: 'image',
  scan: { errors: 0, ok: true, warnings: 1 },
  src: `/resources/social-media/${'a'.repeat(64)}.png`,
  tweetIndex: 1,
};

export const MOCK_RENDERED_CLIP: RenderedSocialMedia = {
  ...MOCK_RENDERED_IMAGE,
  mediaType: 'video',
  src: `/resources/social-media/${'b'.repeat(64)}.mp4`,
};

export const MOCK_SOCIAL_POST_REVIEW: SocialPostReviewData = {
  media: MOCK_RENDERED_IMAGE,
  pollOptions: [],
  postOn: '2026-12-22',
  tweets: ['First tweet of the thread', 'Second tweet, with the picture'],
};
