import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { describe, expect, test, vi } from 'vitest';

import { APEX_INSTALL } from '~/routing/home/data/copy';

import { ApexInstallCommand } from '../ApexInstallCommand';

describe('ApexInstallCommand Component', () => {
  test('shows the install command', () => {
    const component = render(<ApexInstallCommand />);

    expect(component.getByTestId('ApexInstallCommand')).toHaveTextContent(
      APEX_INSTALL.command,
    );
  });

  describe('when Copy is pressed', () => {
    test('writes the command to the clipboard and confirms', async () => {
      const user = userEvent.setup();
      const writeText = vi
        .spyOn(navigator.clipboard, 'writeText')
        .mockResolvedValue();
      const component = render(<ApexInstallCommand />);
      const button = component.getByRole('button', {
        name: APEX_INSTALL.copyLabel,
      });

      await user.click(button);

      expect(writeText).toHaveBeenCalledWith(APEX_INSTALL.command);
      await waitFor(() => {
        expect(button).toHaveTextContent(APEX_INSTALL.copied);
      });
    });
  });
});
