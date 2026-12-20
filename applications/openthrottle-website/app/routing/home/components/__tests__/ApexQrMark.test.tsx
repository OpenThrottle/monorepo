import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, test } from 'vitest';

import { BRAND_MARK_PATHS } from '~/global/data/brand-mark';
import { getQrModules } from '~/routing/home/utils/getQrModules';

import type { ApexQrMarkProps } from '../ApexQrMark';
import { ApexQrMark } from '../ApexQrMark';

describe('ApexQrMark Component', () => {
  let component: RenderResult;
  let props: ApexQrMarkProps;

  beforeEach(() => {
    props = { className: 'size-full' };

    const Component = () => {
      return <ApexQrMark {...props} />;
    };
    const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

    component = render(<RoutesStub />);
  });

  test('is decorative and takes the caller className', () => {
    const mark = component.getByTestId('ApexQrMark');

    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark).toHaveClass('size-full');
  });

  test('draws one dot per dark module', () => {
    const mark = component.getByTestId('ApexQrMark');

    expect(mark.querySelectorAll('circle')).toHaveLength(getQrModules().length);
  });

  test('draws three corner eyes and the gauge mark in the middle', () => {
    const mark = component.getByTestId('ApexQrMark');
    const logo = component.getByTestId('ApexQrMarkLogo');

    expect(mark.querySelectorAll(':scope > g')).toHaveLength(3);
    expect(logo.querySelectorAll('path')).toHaveLength(BRAND_MARK_PATHS.length);
  });
});
