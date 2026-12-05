import type { RenderResult } from '@testing-library/react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { beforeEach, describe, expect, test } from 'vitest';

import { APEX_BYO } from '~/routing/home/data/copy';

import { ApexThreadPicker } from '../ApexThreadPicker';

const { agents, efforts, initialEffort, labels } = APEX_BYO.picker;
const [claude, codex] = agents;

describe('ApexThreadPicker Component', () => {
  let component: RenderResult;

  beforeEach(() => {
    component = render(<ApexThreadPicker className={undefined} />);
  });

  test('renders agent, model and effort as real selects', () => {
    expect(component.getAllByRole('combobox')).toHaveLength(3);
    expect(
      component.getByRole('combobox', { name: labels.agent }),
    ).toHaveTextContent(claude.name);
    expect(
      component.getByRole('combobox', { name: labels.model }),
    ).toHaveTextContent(claude.models[0]);
    expect(
      component.getByRole('combobox', { name: labels.effort }),
    ).toHaveTextContent(initialEffort);
  });

  describe('when another agent is picked', () => {
    test('swaps the model to one that agent offers', async () => {
      const user = userEvent.setup();

      await user.click(component.getByRole('combobox', { name: labels.agent }));
      await user.click(
        await component.findByRole('option', { name: codex.name }),
      );

      expect(
        component.getByRole('combobox', { name: labels.agent }),
      ).toHaveTextContent(codex.name);
      expect(
        component.getByRole('combobox', { name: labels.model }),
      ).toHaveTextContent(codex.models[0]);
    });
  });

  describe('when the agent keeps the current model', () => {
    test('leaves the model alone', async () => {
      const user = userEvent.setup();
      const model = claude.models[1];

      await user.click(component.getByRole('combobox', { name: labels.model }));
      await user.click(await component.findByRole('option', { name: model }));
      await user.click(component.getByRole('combobox', { name: labels.agent }));
      await user.click(
        await component.findByRole('option', { name: claude.name }),
      );

      expect(
        component.getByRole('combobox', { name: labels.model }),
      ).toHaveTextContent(model);
    });
  });

  describe.each(agents.map((agent) => [agent.name, agent] as const))(
    'with %s picked',
    (_name, agent) => {
      test("offers that agent's models under a Model heading", async () => {
        const user = userEvent.setup();

        await user.click(
          component.getByRole('combobox', { name: labels.agent }),
        );
        await user.click(
          await component.findByRole('option', { name: agent.name }),
        );
        await user.click(
          component.getByRole('combobox', { name: labels.model }),
        );

        const options = await component.findAllByRole('option');

        expect(options.map((option) => option.textContent)).toEqual([
          ...agent.models,
        ]);
        expect(
          component.getByText(labels.model, { selector: '[role="group"] > *' }),
        ).toBeInTheDocument();
      });
    },
  );

  test('lists every effort level', async () => {
    const user = userEvent.setup();

    await user.click(component.getByRole('combobox', { name: labels.effort }));

    expect(await component.findAllByRole('option')).toHaveLength(
      efforts.length,
    );
  });
});
