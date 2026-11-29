import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { SocialPostApprovalBadges } from '~/routing/plans/components/SocialPostApprovalBadges';
import {
  MOCK_RENDERED_CLIP,
  MOCK_RENDERED_IMAGE,
} from '~/routing/plans/data/mock.social-post-review';

describe('SocialPostApprovalBadges', () => {
  describe('when the media would post', () => {
    test('renders nothing', () => {
      const component = render(
        <SocialPostApprovalBadges media={MOCK_RENDERED_IMAGE} />,
      );

      expect(component.queryByTestId('SocialPostApprovalBadges')).toBeNull();
    });
  });

  describe('when the post has no rendered media', () => {
    test('renders nothing for manual and none', () => {
      const manual = render(
        <SocialPostApprovalBadges
          media={{ kind: 'manual', note: 'Record it' }}
        />,
      );
      const none = render(
        <SocialPostApprovalBadges media={{ kind: 'none' }} />,
      );

      expect(manual.queryByTestId('SocialPostApprovalBadges')).toBeNull();
      expect(none.queryByTestId('SocialPostApprovalBadges')).toBeNull();
    });
  });

  describe.each([
    'file-missing',
    'missing',
    'scan-failed',
    'sha-mismatch',
    'stale',
  ] as const)('when the poster would refuse it as %s', (reason) => {
    test('warns with the reason', () => {
      const component = render(
        <SocialPostApprovalBadges
          media={{
            ...MOCK_RENDERED_CLIP,
            blocker: { detail: 'why', reason },
          }}
        />,
      );

      expect(
        component.getByTestId('social-post-approval-warning'),
      ).toHaveAttribute('data-reason', reason);
    });
  });

  describe('when freshness could not be computed', () => {
    test('says freshness is unknown, not stale', () => {
      const component = render(
        <SocialPostApprovalBadges
          media={{ ...MOCK_RENDERED_IMAGE, freshnessUnknown: true }}
        />,
      );

      expect(
        component.getByTestId('social-post-freshness-unknown'),
      ).toBeInTheDocument();
      expect(
        component.queryByTestId('social-post-approval-warning'),
      ).toBeNull();
    });
  });
});
