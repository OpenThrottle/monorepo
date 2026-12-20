import {
  cn,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { APEX_BYO } from '~/routing/home/data/copy';

export interface ApexThreadPickerProps {
  readonly className: string | undefined;
}

/**
 * @description The per-thread agent, model and effort picker, as the Mac
 * app shows it. Picking another agent swaps in its models and efforts,
 * keeping the current choice when the new list has it; an agent with no
 * efforts leaves the Effort select empty and disabled.
 */
export const ApexThreadPicker = (
  props: ApexThreadPickerProps,
): React.ReactElement => {
  const { className } = props;

  // Hooks
  const { agents, defaultEffort, label, labels } = APEX_BYO.picker;
  const [agentName, setAgentName] = React.useState<string>(agents[0].name);
  const [model, setModel] = React.useState<string>(agents[0].models[0]);
  const [effort, setEffort] = React.useState<string>(defaultEffort);

  // Setup
  const agent =
    agents.find((candidate) => {
      return candidate.name === agentName;
    }) ?? agents[0];
  const trigger = `border-apex-paper/16 bg-apex-paper/4 h-auto w-auto gap-[7px] rounded-[9px] px-3 py-2 text-[14px] font-medium focus:ring-offset-0 [&>svg]:opacity-60`;

  const menu = `bg-apex-ink-raised text-apex-paper border-apex-paper/14 font-body rounded-[11px] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)]`;
  const heading = `text-apex-paper/45 pt-1 pb-1 text-[12px] font-medium`;
  const item = `focus:bg-apex-paper/8 focus:text-apex-paper rounded-[7px] py-2 text-[14px]`;

  // Handlers
  const handleAgentChange = (value: string): void => {
    const next = agents.find((candidate) => {
      return candidate.name === value;
    });
    const keepsModel =
      next?.models.some((candidate) => {
        return candidate === model;
      }) ?? false;

    const nextEfforts: readonly string[] = next?.efforts ?? [];

    setAgentName(value);
    if (!keepsModel && next) {
      setModel(next.models[0]);
    }
    if (!nextEfforts.includes(effort)) {
      const fallback = nextEfforts.includes(defaultEffort) ? defaultEffort : '';

      setEffort(nextEfforts[0] === undefined ? '' : fallback);
    }
  };

  // Markup
  const renderSelect = (
    name: string,
    value: string,
    options: readonly string[],
    onChange: (next: string) => void,
    isPrimary: boolean,
  ): React.ReactElement => {
    const items = options.map((option) => (
      <SelectItem className={item} key={option} value={option}>
        {option}
      </SelectItem>
    ));

    return (
      <Select
        disabled={options.length === 0}
        onValueChange={onChange}
        value={value}
      >
        <SelectTrigger
          aria-label={name}
          className={cn(
            trigger,
            isPrimary ? 'text-apex-paper' : 'text-apex-paper/80',
          )}
        >
          <SelectValue placeholder={name}>
            {value === '' ? name : value}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className={menu}>
          <SelectGroup>
            <SelectLabel className={heading}>{name}</SelectLabel>
            {items}
          </SelectGroup>
        </SelectContent>
      </Select>
    );
  };

  const agentNames = agents.map((candidate) => candidate.name);

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      className={cn(
        'border-apex-paper/14 bg-apex-ink flex flex-wrap items-center gap-2.5 rounded-[14px] border px-4 py-3.5',
        className,
      )}
      data-testid="ApexThreadPicker"
    >
      <span className="text-apex-paper/60 mr-1 text-[13px]">{label}</span>
      {renderSelect(
        labels.agent,
        agentName,
        agentNames,
        handleAgentChange,
        true,
      )}
      {renderSelect(labels.model, model, agent.models, setModel, false)}
      {renderSelect(labels.effort, effort, agent.efforts, setEffort, false)}
    </div>
  );
};
