import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { APEX_HERO } from '~/routing/home/data/copy';

vi.mock('~/global/utils/blog-enabled', () => ({ isBlogEnabled: () => false }));

const { ApexHero } = await import('../ApexHero');

describe('ApexHero Component', () => {
  let component: RenderResult;

  beforeEach(() => {
    const Component = () => {
      return <ApexHero />;
    };
    const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

    component = render(<RoutesStub />);
  });

  test('is the page top anchor and carries the nav', () => {
    expect(component.getByTestId('ApexHero')).toHaveAttribute('id', 'top');
    expect(component.getByRole('banner')).toBeInTheDocument();
  });

  test('renders the headline as the only h1', () => {
    const headings = component.getAllByRole('heading', { level: 1 });

    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(APEX_HERO.headline.first);
  });

  test('links the .dmg download to the download route', () => {
    expect(
      component.getByRole('link', { name: APEX_HERO.download.label }),
    ).toHaveAttribute('href', APEX_HERO.download.href);
  });

  test('describes the speedometer scene as one image', () => {
    expect(
      component.getByRole('img', { name: APEX_HERO.sceneLabel }),
    ).toBeInTheDocument();
  });

  describe('motion', () => {
    test('ships its keyframes with the server render', () => {
      const style = component.getByTestId('ApexHero').querySelector('style');

      expect(style?.textContent).toContain('@keyframes apex-car');
    });

    test('stops every animated element when motion is reduced', () => {
      const hero = component.getByTestId('ApexHero');
      const style = hero.querySelector('style')?.textContent ?? '';
      const animated = Array.from(
        hero.querySelectorAll<HTMLElement | SVGElement>('[style*="animation"]'),
      );

      expect(style).toMatch(
        /prefers-reduced-motion: reduce\)\{\[data-apex-motion\]\{animation:none/,
      );
      expect(animated.length).toBeGreaterThan(0);
      animated.forEach((element) => {
        expect(element).toHaveAttribute('data-apex-motion');
      });
    });
  });
});
