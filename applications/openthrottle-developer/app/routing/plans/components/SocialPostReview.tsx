import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { SocialPostApprovalBadges } from '~/routing/plans/components/SocialPostApprovalBadges';
import { SocialPostMedia } from '~/routing/plans/components/SocialPostMedia';
import { SOCIAL_POST_REVIEW_COPY } from '~/routing/plans/data/copy';
import type { SocialPostReviewData } from '~/routing/plans/types/social-post-review';

export interface SocialPostReviewProps {
  readonly review: SocialPostReviewData | null;
}

/**
 * @description The review card on a social task's page, under the status chip: warning badges when
 * the media would not pass the poster's gate, every tweet of the post (a thread lists each), the
 * tweet the media attaches to, the media itself and `postOn`, so a human approves the text and the
 * picture together. Renders nothing for a task that is not a social post.
 */
export const SocialPostReview = (
  props: SocialPostReviewProps,
): React.ReactElement | null => {
  const { review } = props;

  // Hooks

  // Setup
  const media = review?.media;
  const mediaTweetIndex = media?.kind === 'rendered' ? media.tweetIndex : -1;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit
  if (review === null || media === undefined) {
    return null;
  }

  return (
    <Card data-testid="SocialPostReview">
      <CardHeader>
        <CardTitle>{SOCIAL_POST_REVIEW_COPY.heading}</CardTitle>
        <SocialPostApprovalBadges media={media} />
        <p className="text-muted-foreground text-sm">
          {SOCIAL_POST_REVIEW_COPY.postOnLabel}{' '}
          <time data-testid="social-post-post-on" dateTime={review.postOn}>
            {review.postOn}
          </time>
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className="space-y-3">
          {review.tweets.map((tweet, index) => (
            <li
              className="border-border space-y-2 rounded-md border p-3"
              data-testid="social-post-tweet"
              key={index}
            >
              <p className="text-sm whitespace-pre-wrap">{tweet}</p>
              {index === mediaTweetIndex && (
                <Badge
                  color="sky"
                  data-testid="social-post-media-marker"
                  size="xs"
                >
                  {SOCIAL_POST_REVIEW_COPY.mediaAttachesHere}
                </Badge>
              )}
            </li>
          ))}
        </ol>
        {review.pollOptions.length > 0 && (
          <section aria-label={SOCIAL_POST_REVIEW_COPY.pollOptionsHeading}>
            <ul className="list-inside list-disc text-sm">
              {review.pollOptions.map((option, index) => (
                <li data-testid="social-post-poll-option" key={index}>
                  {option}
                </li>
              ))}
            </ul>
          </section>
        )}
        <SocialPostMedia media={media} />
      </CardContent>
    </Card>
  );
};
