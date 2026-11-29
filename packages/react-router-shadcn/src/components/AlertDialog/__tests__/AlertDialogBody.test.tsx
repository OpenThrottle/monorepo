import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@openthrottle/react-router-shadcn';
import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import * as React from 'react';
import { beforeEach, describe, expect, test } from 'vitest';

describe('AlertDialogBody Component', () => {
  let component: RenderResult;

  beforeEach(() => {
    component = render(
      <AlertDialog defaultOpen={true}>
        <AlertDialogContent>
          <AlertDialogHeader data-testid="header">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogBody className="my-body" data-testid="body">
            Content
          </AlertDialogBody>
          <AlertDialogFooter data-testid="footer" />
        </AlertDialogContent>
      </AlertDialog>,
    );
  });

  test('caps the content to the viewport as a flex column', () => {
    expect(component.getByRole('alertdialog')).toHaveClass(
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
    const dialog = component.getByRole('alertdialog');
    const body = component.getByTestId('body');

    for (const id of ['header', 'footer']) {
      const region = component.getByTestId(id);
      expect(region.parentElement).toBe(dialog);
      expect(region).toHaveClass('shrink-0');
      expect(body).not.toContainElement(region);
    }
    expect(body.parentElement).toBe(dialog);
  });
});
