import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { SocialPostMedia } from '~/routing/plans/components/SocialPostMedia';
import {
  MOCK_RENDERED_CLIP,
  MOCK_RENDERED_IMAGE,
} from '~/routing/plans/data/mock.social-post-review';

describe('SocialPostMedia', () => {
  describe('with a rendered image', () => {
    test('shows the image with its alt text and scan result', () => {
      const component = render(<SocialPostMedia media={MOCK_RENDERED_IMAGE} />);

      expect(component.getByRole('img')).toHaveAttribute(
        'src',
        MOCK_RENDERED_IMAGE.src,
      );
      expect(component.getByRole('img')).toHaveAttribute(
        'alt',
        MOCK_RENDERED_IMAGE.alt,
      );
      expect(component.getByTestId('social-post-alt')).toHaveTextContent(
        MOCK_RENDERED_IMAGE.alt,
      );
      expect(component.getByTestId('social-post-scan')).toHaveAttribute(
        'data-ok',
        'true',
      );
    });
  });

  describe('with a rendered clip', () => {
    test('shows a muted inline video with controls', () => {
      const component = render(<SocialPostMedia media={MOCK_RENDERED_CLIP} />);
      const video = component.getByTestId('social-post-video');

      expect(video).toHaveAttribute('src', MOCK_RENDERED_CLIP.src);
      expect(video).toHaveAttribute('controls');
      expect(video).toHaveProperty('muted', true);
      expect(component.queryByRole('img')).toBeNull();
    });
  });

  describe('when the file is not on this machine', () => {
    test('shows a note instead of a broken image', () => {
      const component = render(
        <SocialPostMedia media={{ ...MOCK_RENDERED_IMAGE, src: undefined }} />,
      );

      expect(
        component.getByTestId('social-post-asset-remote'),
      ).toBeInTheDocument();
      expect(component.queryByRole('img')).toBeNull();
    });
  });

  describe('when the scan failed', () => {
    test('marks the scan as not ok', () => {
      const component = render(
        <SocialPostMedia
          media={{
            ...MOCK_RENDERED_IMAGE,
            scan: { errors: 2, ok: false, warnings: 0 },
          }}
        />,
      );

      expect(component.getByTestId('social-post-scan')).toHaveAttribute(
        'data-ok',
        'false',
      );
    });
  });

  describe('with a manual spec', () => {
    test('shows its note and no media element', () => {
      const component = render(
        <SocialPostMedia
          media={{ kind: 'manual', note: 'Screen recording across tweets' }}
        />,
      );

      expect(
        component.getByTestId('social-post-manual-note'),
      ).toHaveTextContent('Screen recording across tweets');
      expect(component.queryByRole('img')).toBeNull();
      expect(component.queryByTestId('social-post-video')).toBeNull();
    });
  });

  describe('without media', () => {
    test('renders nothing', () => {
      const component = render(<SocialPostMedia media={{ kind: 'none' }} />);

      expect(component.queryByTestId('SocialPostMedia')).toBeNull();
    });
  });
});
