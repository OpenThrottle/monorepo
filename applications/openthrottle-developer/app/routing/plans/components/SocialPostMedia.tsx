import { fillTemplate } from '@openthrottle/nodejs-utils';
import * as React from 'react';

import { SOCIAL_POST_REVIEW_COPY } from '~/routing/plans/data/copy';
import type { SocialMediaReview } from '~/routing/plans/types/social-post-review';

export interface SocialPostMediaProps {
  readonly media: SocialMediaReview;
}

/**
 * @description The media of a social post as the reviewer sees it: the image, or a clip with
 * controls, its alt text and its leak-scan result. A file that is not on this machine shows a
 * note instead of a broken image; a `manual` spec shows its note and "posted by hand".
 */
export const SocialPostMedia = (
  props: SocialPostMediaProps,
): React.ReactElement | null => {
  const { media } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit
  if (media.kind === 'none') {
    return null;
  }

  if (media.kind === 'manual') {
    return (
      <div className="space-y-1 text-sm" data-testid="SocialPostMedia">
        <p data-testid="social-post-manual-note">{media.note}</p>
        <p className="text-muted-foreground">
          {SOCIAL_POST_REVIEW_COPY.manualPostedByHand}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2 text-sm" data-testid="SocialPostMedia">
      {media.src === undefined && (
        <p
          className="text-muted-foreground border-border rounded-md border border-dashed p-4"
          data-testid="social-post-asset-remote"
        >
          {SOCIAL_POST_REVIEW_COPY.assetOnRenderingMachine}
        </p>
      )}
      {media.src !== undefined && media.mediaType === 'image' && (
        <img
          alt={media.alt}
          className="border-border max-h-96 w-auto max-w-full rounded-md border"
          data-testid="social-post-image"
          src={media.src}
        />
      )}
      {media.src !== undefined && media.mediaType === 'video' && (
        <video
          aria-label={media.alt}
          className="border-border max-h-96 w-auto max-w-full rounded-md border"
          controls={true}
          data-testid="social-post-video"
          muted={true}
          playsInline={true}
          src={media.src}
        />
      )}
      <p>
        <span className="text-muted-foreground">
          {SOCIAL_POST_REVIEW_COPY.altLabel}{' '}
        </span>
        <span data-testid="social-post-alt">{media.alt}</span>
      </p>
      {media.scan !== undefined && (
        <p data-ok={media.scan.ok} data-testid="social-post-scan">
          <span className="text-muted-foreground">
            {SOCIAL_POST_REVIEW_COPY.scanLabel}{' '}
          </span>
          {media.scan.ok
            ? SOCIAL_POST_REVIEW_COPY.scanOk
            : SOCIAL_POST_REVIEW_COPY.scanFailed}
          {fillTemplate(SOCIAL_POST_REVIEW_COPY.scanCounts, {
            errors: String(media.scan.errors),
            warnings: String(media.scan.warnings),
          })}
        </p>
      )}
    </div>
  );
};
