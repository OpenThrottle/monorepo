import { render } from '@testing-library/react';
import * as React from 'react';
import { createRoutesStub } from 'react-router';
import { describe, expect, test } from 'vitest';

import { APEX_CLOSE } from '~/routing/home/data/copy';

import { ApexClose } from '../ApexClose';

const renderClose = () => {
  const Component = () => {
    return <ApexClose />;
  };
  const RoutesStub = createRoutesStub([{ Component, path: '/' }]);

  return render(<RoutesStub />);
};

describe('ApexClose Component', () => {
  test('renders the closing h2, the install command and the .dmg download', () => {
    const component = renderClose();

    expect(component.getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(component.getByTestId('ApexInstallCommand')).toBeInTheDocument();
    expect(
      component.getByRole('link', { name: APEX_CLOSE.download.label }),
    ).toHaveAttribute('href', APEX_CLOSE.download.href);
    // expect(component.getByTestId('ApexCloseCta')).toHaveAttribute(
    //   'href',
    //   APEX_CLOSE.cta.href,
    // );
  });
});
