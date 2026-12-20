import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { describe, expect, test } from 'vitest';

import { APEX_FAQ } from '~/routing/home/data/copy';

import { ApexFaq } from '../ApexFaq';

const [first, second] = APEX_FAQ.questions;

describe('ApexFaq Component', () => {
  test('is the #faq anchor with one collapsed trigger per question', () => {
    const component = render(<ApexFaq />);
    const triggers = component.getAllByRole('button');

    expect(component.getByTestId('ApexSection')).toHaveAttribute('id', 'faq');
    expect(triggers).toHaveLength(APEX_FAQ.questions.length);
    triggers.forEach((trigger) => {
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('when a question is opened', () => {
    test('shows its answer and closes the one that was open', async () => {
      const user = userEvent.setup();
      const component = render(<ApexFaq />);

      await user.click(
        component.getByRole('button', { name: first?.question }),
      );
      await waitFor(() => {
        expect(component.getByText(first?.answer ?? '')).toBeVisible();
      });

      await user.click(
        component.getByRole('button', { name: second?.question }),
      );
      await waitFor(() => {
        expect(
          component.getByRole('button', { name: first?.question }),
        ).toHaveAttribute('aria-expanded', 'false');
      });
    });
  });
});
