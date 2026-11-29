import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@openthrottle/react-router-shadcn';
import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { beforeEach, describe, expect, test } from 'vitest';

describe('DialogBody Component', () => {
  let component: RenderResult;

  beforeEach(() => {
    component = render(
      <Dialog defaultOpen={true}>
        <DialogContent>
          <DialogHeader data-testid="header">
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Description</DialogDescription>
          </DialogHeader>
          <DialogBody className="my-body" data-testid="body">
            <input aria-label="Field" />
          </DialogBody>
          <DialogFooter data-testid="footer">
            <button type="button">Save</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );
  });

  test('caps the content to the viewport as a flex column', () => {
    expect(component.getByRole('dialog')).toHaveClass(
      'flex',
      'flex-col',
      'max-h-[calc(100dvh-2rem)]',
      'overflow-y-auto',
    );
  });

  test('scrolls the body and merges className', () => {
    expect(component.getByTestId('body')).toHaveClass(
      'min-h-0',
      'flex-1',
      'overflow-y-auto',
      'overscroll-contain',
      'relative',
      'my-body',
    );
  });

  test('keeps the header and footer outside the scrolling body', () => {
    const dialog = component.getByRole('dialog');
    const body = component.getByTestId('body');

    for (const id of ['header', 'footer']) {
      const region = component.getByTestId(id);
      expect(region.parentElement).toBe(dialog);
      expect(region).toHaveClass('shrink-0');
      expect(body).not.toContainElement(region);
    }
    expect(body.parentElement).toBe(dialog);
  });

  test('traps focus within the dialog', async () => {
    const user = userEvent.setup();
    const dialog = component.getByRole('dialog');

    // Three tab stops, so a fourth Tab has to wrap rather than escape.
    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();

    expect(dialog).toContainElement(
      dialog.ownerDocument.querySelector<HTMLElement>(':focus'),
    );
  });

  test('closes from the close button', async () => {
    const user = userEvent.setup();

    await user.click(component.getByRole('button', { name: 'Close' }));

    expect(component.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
