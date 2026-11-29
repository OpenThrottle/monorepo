import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { SocialPostReview } from '~/routing/plans/components/SocialPostReview';
import { MOCK_SOCIAL_POST_REVIEW } from '~/routing/plans/data/mock.social-post-review';

describe('SocialPostReview', () => {
  describe('with a thread', () => {
    test('lists every tweet and marks the one the media attaches to', () => {
      const component = render(
        <SocialPostReview review={MOCK_SOCIAL_POST_REVIEW} />,
      );
      const tweets = component.getAllByTestId('social-post-tweet');

      expect(tweets).toHaveLength(2);
      expect(
        tweets[0]?.querySelector('[data-testid="social-post-media-marker"]'),
      ).toBeNull();
      expect(
        tweets[1]?.querySelector('[data-testid="social-post-media-marker"]'),
      ).not.toBeNull();
    });

    test('shows postOn and the media next to the text', () => {
      const component = render(
        <SocialPostReview review={MOCK_SOCIAL_POST_REVIEW} />,
      );

      expect(component.getByTestId('social-post-post-on')).toHaveAttribute(
        'datetime',
        MOCK_SOCIAL_POST_REVIEW.postOn,
      );
      expect(component.getByRole('img')).toBeInTheDocument();
    });
  });

  describe('with a manual media spec', () => {
    test('shows the note and no marker', () => {
      const component = render(
        <SocialPostReview
          review={{
            ...MOCK_SOCIAL_POST_REVIEW,
            media: { kind: 'manual', note: 'Record it by hand' },
          }}
        />,
      );

      expect(
        component.getByTestId('social-post-manual-note'),
      ).toBeInTheDocument();
      expect(component.queryByTestId('social-post-media-marker')).toBeNull();
    });
  });

  describe('with a poll', () => {
    test('lists its options', () => {
      const component = render(
        <SocialPostReview
          review={{
            ...MOCK_SOCIAL_POST_REVIEW,
            media: { kind: 'none' },
            pollOptions: ['Yes', 'No'],
            tweets: ['Do you like polls?'],
          }}
        />,
      );

      expect(component.getAllByTestId('social-post-poll-option')).toHaveLength(
        2,
      );
    });
  });
});
