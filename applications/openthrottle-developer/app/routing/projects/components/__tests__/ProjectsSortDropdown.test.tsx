import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';

import type {
  ProjectsSortBy,
  ProjectsSortOrder,
} from '~/routing/prompts/config/types';

import { ProjectsSortDropdown } from '../ProjectsSortDropdown';

/** @description Feeds an intentionally invalid sort value without a type assertion. */
function asSortBy(value: string): ProjectsSortBy;
function asSortBy(value: string): unknown {
  return value;
}

describe('ProjectsSortDropdown', () => {
  test('renders current sort label and calls onChange when selection changes', async () => {
    const onChange =
      vi.fn<(sortBy: ProjectsSortBy, sortOrder: ProjectsSortOrder) => void>();
    const user = userEvent.setup();
    const component = render(
      <ProjectsSortDropdown
        onChange={onChange}
        sortBy="createdAt"
        sortOrder="desc"
      />,
    );
    const combobox = component.getByRole('combobox', { name: 'Sort projects' });
    expect(combobox).toHaveTextContent('Newest first');

    await user.click(combobox);
    await user.click(component.getByRole('option', { name: 'Name A-Z' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('name', 'asc');
  });

  test('resolves invalid sort pair to createdAt-desc display', () => {
    const component = render(
      <ProjectsSortDropdown
        onChange={() => {}}
        sortBy={asSortBy('invalid')}
        sortOrder="desc"
      />,
    );
    const combobox = component.getByRole('combobox', { name: 'Sort projects' });
    expect(combobox).toHaveTextContent('Newest first');
  });

  test('renders the selected label in the server markup', () => {
    // Radix fills a childless SelectValue only after hydration; the label must be in the SSR HTML.
    const html = renderToString(
      <ProjectsSortDropdown
        onChange={() => {}}
        sortBy="createdAt"
        sortOrder="desc"
      />,
    );

    expect(html).toContain('>Newest first<');
  });
});
