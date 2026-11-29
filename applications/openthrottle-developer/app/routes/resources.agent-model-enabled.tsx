import { executeGraphqlWithAuth } from '@openthrottle/react-router-graphql';

import type { Route } from '@/app/routes/+types/resources.agent-model-enabled';
import { SetAgentModelEnabledDocument } from '~/__generated__/graphql';

/** @description JSON shape returned by the toggle (mirrors SetAgentModelEnabledResult + a client error slot). */
export interface AgentModelEnabledActionResult {
  readonly driver: string;
  readonly enabled: boolean;
  readonly errorMessage: string | null;
  readonly model: string;
}

/**
 * @description Resource route action backing the /settings/agents per-MODEL enable/disable toggle —
 * `POST /resources/agent-model-enabled` with `driver` + `model` + `enabled` fields. The server
 * re-validates the driver against the drivers registry and enforces the SETTINGS_WRITE permission,
 * so a forged post from a user without permission is rejected server-side. On failure the caller
 * reverts optimistically and surfaces `errorMessage`.
 */
export const action = async (
  args: Route.ActionArgs,
): Promise<AgentModelEnabledActionResult> => {
  const formData = await args.request.formData();
  const driver = String(formData.get('driver') ?? '');
  const model = String(formData.get('model') ?? '');
  const enabled = formData.get('enabled') === 'true';

  try {
    const data = await executeGraphqlWithAuth(
      args.request,
      SetAgentModelEnabledDocument,
      { driver, enabled, model },
    );
    return {
      driver: data.setAgentModelEnabled.driver,
      enabled: data.setAgentModelEnabled.enabled,
      errorMessage: null,
      model: data.setAgentModelEnabled.model,
    };
  } catch (error) {
    // Report the pre-toggle state so the optimistic UI can revert.
    return {
      driver,
      enabled: !enabled,
      errorMessage:
        error instanceof Error ? error.message : 'Failed to update the model.',
      model,
    };
  }
};
