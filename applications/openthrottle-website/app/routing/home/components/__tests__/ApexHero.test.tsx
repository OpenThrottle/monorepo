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

  describe('headline rotation', () => {
    test('is one h1 named for the lead headline only', () => {
      const [lead] = APEX_HERO.headlines;
      const headings = component.getAllByRole('heading', { level: 1 });

      expect(headings).toHaveLength(1);
      expect(headings[0]).toHaveAccessibleName(`${lead.first}.${lead.second}.`);
    });

    test('stacks every headline in one grid cell, the rest hidden', () => {
      const variants = Array.from(
        component
          .getByRole('heading', { level: 1 })
          .querySelectorAll<HTMLElement>('[data-apex-headline]'),
      );

      expect(variants).toHaveLength(APEX_HERO.headlines.length);
      variants.forEach((variant, index) => {
        const isLead = index === 0;

        expect(variant).toHaveClass('[grid-area:1/1]');
        expect(variant.style.opacity).toBe(isLead ? '1' : '0');
        expect(variant.getAttribute('aria-hidden')).toBe(
          isLead ? null : 'true',
        );
      });
    });
  });

  test('links the .dmg download to the latest GitHub release', () => {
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
