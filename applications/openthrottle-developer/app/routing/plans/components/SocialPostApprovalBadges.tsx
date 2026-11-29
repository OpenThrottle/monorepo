import { Badge } from '@openthrottle/react-router-shadcn';
import { TriangleAlertIcon } from 'lucide-react';
import * as React from 'react';

import { SOCIAL_POST_REVIEW_COPY } from '~/routing/plans/data/copy';
import type { SocialMediaReview } from '~/routing/plans/types/social-post-review';

export interface SocialPostApprovalBadgesProps {
  readonly media: SocialMediaReview;
}

/**
 * @description Warning badges shown next to the task's status control when a social post's
 * screenshot or clip would not pass the poster's gate (no asset, file missing, sha mismatch,
 * failed scan, stale), or when staleness could not be checked. The page only warns; the poster is
 * the hard gate. Renders nothing for a post whose media is fine, manual or absent.
 */
export const SocialPostApprovalBadges = (
  props: SocialPostApprovalBadgesProps,
): React.ReactElement | null => {
  const { media } = props;

  // Hooks

  // Setup
  const rendered = media.kind === 'rendered' ? media : undefined;

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit
  if (
    rendered === undefined ||
    (rendered.blocker === undefined && !rendered.freshnessUnknown)
  ) {
    return null;
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      data-testid="SocialPostApprovalBadges"
    >
      {rendered.blocker !== undefined && (
        <Badge
          color="amber"
          data-reason={rendered.blocker.reason}
          data-testid="social-post-approval-warning"
          size="xs"
          title={rendered.blocker.detail}
        >
          <TriangleAlertIcon />
          {SOCIAL_POST_REVIEW_COPY.blockerLabels[rendered.blocker.reason]}
        </Badge>
      )}
      {rendered.freshnessUnknown && (
        <Badge
          color="slate"
          data-testid="social-post-freshness-unknown"
          size="xs"
        >
          {SOCIAL_POST_REVIEW_COPY.freshnessUnknown}
        </Badge>
      )}
    </div>
  );
};
