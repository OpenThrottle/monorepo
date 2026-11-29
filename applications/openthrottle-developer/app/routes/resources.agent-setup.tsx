import { executeGraphqlWithAuth } from '@openthrottle/react-router-graphql';

import type { Route } from '@/app/routes/+types/resources.agent-setup';
import {
  InstallAgentCliDocument,
  UpdateAgentCliDocument,
} from '~/__generated__/graphql';

/** @description JSON shape returned by the install/update intents (mirrors StartAgentSetupResult). */
export interface AgentSetupActionResult {
  readonly disabled: boolean;
  readonly driver: string;
  readonly errorMessage: string | null;
  readonly mode: string;
  readonly runId: string | null;
}

/**
 * @description Resource route action backing the /settings/agents install/update controls —
 * `POST /resources/agent-setup`. `intent=update` runs updateAgentCli; anything else runs
 * installAgentCli. Takes only a `driver` id; the server re-validates it against the drivers
 * registry and enforces the SETTINGS_WRITE permission + the OT_AGENT_CLI_INSTALL_ENABLED flag, so a
 * forged post from a user without permission (or with the flag off) is rejected server-side.
 */
export const action = async (
  args: Route.ActionArgs,
): Promise<AgentSetupActionResult> => {
  const formData = await args.request.formData();
  const driver = String(formData.get('driver') ?? '');
  const isUpdate = formData.get('intent') === 'update';

  try {
    if (isUpdate) {
      const data = await executeGraphqlWithAuth(
        args.request,
        UpdateAgentCliDocument,
        { driver },
      );
      const result = data.updateAgentCli;
      return {
        disabled: result.disabled,
        driver: result.driver,
        errorMessage: result.errorMessage ?? null,
        mode: result.mode,
        runId: result.runId ?? null,
      };
    }

    const data = await executeGraphqlWithAuth(
      args.request,
      InstallAgentCliDocument,
      { driver },
    );
    const result = data.installAgentCli;
    return {
      disabled: result.disabled,
      driver: result.driver,
      errorMessage: result.errorMessage ?? null,
      mode: result.mode,
      runId: result.runId ?? null,
    };
  } catch (error) {
    return {
      disabled: false,
      driver,
      errorMessage:
        error instanceof Error ? error.message : 'Failed to start the run.',
      mode: isUpdate ? 'update' : 'install',
      runId: null,
    };
  }
};
