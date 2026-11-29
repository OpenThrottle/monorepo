import {
  Switch,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { useFetcher, useRevalidator } from 'react-router';

import type { action as agentModelEnabledAction } from '~/routes/resources.agent-model-enabled';
import { SETTINGS_AGENTS_COPY } from '~/routing/settings/data/copy';

/** @description Resource-route action path backing the per-model enable/disable toggle. */
const AGENT_MODEL_ENABLED_ACTION = '/resources/agent-model-enabled';

export interface SettingsAgentsModelToggleProps {
  /**
   * True when the parent agent is disabled: an agent-OFF hard-overrides every
   * model, so the control is inert (and a tooltip explains why).
   */
  agentDisabled: boolean;
  /** Server-computed: current user holds SETTINGS_WRITE. */
  canManage: boolean;
  /** Driver id this model belongs to. */
  driver: string;
  /** Effective per-model enablement from the loader (server truth). */
  enabled: boolean;
  /** The model id this toggle controls. */
  model: string;
}

export const SettingsAgentsModelToggle = (
  props: SettingsAgentsModelToggleProps,
): React.ReactElement => {
  const { agentDisabled, driver, canManage, enabled, model } = props;

  // Hooks
  const fetcher = useFetcher<typeof agentModelEnabledAction>();
  const revalidator = useRevalidator();

  // Setup
  // While a toggle is in flight, reflect the submitted value optimistically;
  // otherwise show the loader's server truth.
  const submittedEnabled = fetcher.formData?.get('enabled');
  const isOptimistic = fetcher.state !== 'idle' && submittedEnabled != null;
  const submittedValue = submittedEnabled === 'true';
  const optimisticEnabled = isOptimistic ? submittedValue : enabled;
  const disabled = !canManage || agentDisabled || fetcher.state !== 'idle';
  const errorMessage = fetcher.data?.errorMessage ?? null;
  const { modelsAgentOffReason, toggleDisabledReason } = SETTINGS_AGENTS_COPY;
  const reason = agentDisabled ? modelsAgentOffReason : toggleDisabledReason;
  const isEditable = canManage && !agentDisabled;

  // Handlers
  const handleCheckedChange = (next: boolean): void => {
    fetcher.submit(
      { driver, enabled: String(next), model },
      { action: AGENT_MODEL_ENABLED_ACTION, method: 'post' },
    );
  };

  // Markup
  const control = (
    <Switch
      aria-label={SETTINGS_AGENTS_COPY.modelToggleLabel}
      checked={optimisticEnabled}
      data-testid={`SettingsAgentsModelToggle-${driver}-${model}`}
      disabled={disabled}
      onCheckedChange={handleCheckedChange}
      size="sm"
    />
  );
  const lockedControl = (
    <Tooltip>
      <TooltipTrigger asChild={true}>
        {/* A disabled Switch swallows pointer events, so wrap it to keep the tooltip reachable. */}
        <span className="inline-flex">{control}</span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
  const errorMarkup = (
    <p className="text-destructive text-xs">{errorMessage}</p>
  );

  // Life Cycle
  const revalidatedRef = React.useRef(false);
  React.useEffect(() => {
    // Once the mutation settles cleanly, refetch the loader so every surface
    // (this row + the composer pickers) re-reflects the persisted state.
    if (fetcher.state === 'idle' && fetcher.data != null) {
      if (!revalidatedRef.current && fetcher.data.errorMessage == null) {
        revalidatedRef.current = true;
        revalidator.revalidate();
      }
    } else {
      revalidatedRef.current = false;
    }
  }, [fetcher.state, fetcher.data, revalidator]);

  // 🔌 Short Circuit

  return (
    <div className="flex flex-col items-start gap-1">
      {isEditable ? control : lockedControl}
      {errorMessage != null ? errorMarkup : null}
    </div>
  );
};
