import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test } from 'vitest';

import Component from '../_index';

describe('routes/_index.tsx', () => {
  let component: RenderResult;

  beforeEach(() => {
    const RoutesStub = createRoutesStub([
      {
        Component,
        index: true,
        path: '/',
      },
    ]);

    component = render(<RoutesStub initialEntries={['/']} />);
  });

  test('renders the landing sections under the Apex hero', async () => {
    expect(
      await component.findByRole('heading', { level: 1 }),
    ).toBeInTheDocument();

    // Every Apex section is present, under one main landmark.
    [
      'ApexHero',
      'ApexAppWindow',
      'ApexAgentsStrip',
      'ApexNumbers',
      'ApexInstaller',
      'ApexProductRow',
      'ApexVignettes',
      'ApexClose',
    ].forEach((testId) => {
      expect(component.getAllByTestId(testId).length).toBeGreaterThan(0);
    });
    expect(component.getByRole('main')).toBeInTheDocument();
    expect(component.getByRole('contentinfo')).toBeInTheDocument();
  });

  test('carries every in-page anchor the nav links to', async () => {
    await component.findByRole('heading', { level: 1 });

    ['top', 'install', 'product', 'faq'].forEach((id) => {
      expect(document.getElementById(id)).not.toBeNull();
    });
  });
});
