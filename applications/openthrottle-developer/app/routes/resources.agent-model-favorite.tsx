import { executeGraphqlWithAuth } from '@openthrottle/react-router-graphql';

import type { Route } from '@/app/routes/+types/resources.agent-model-favorite';
import { SetAgentModelFavoriteDocument } from '~/__generated__/graphql';

/** @description JSON shape returned by the toggle (mirrors SetAgentModelFavoriteResult + a client error slot). */
export interface AgentModelFavoriteActionResult {
  readonly driver: string;
  readonly errorMessage: string | null;
  readonly favorite: boolean;
  readonly model: string;
}

/**
 * @description Resource route action backing the /settings/agents per-MODEL favorite toggle —
 * `POST /resources/agent-model-favorite` with `driver` + `model` + `favorite` fields. The server
 * re-validates the driver against the drivers registry and enforces the SETTINGS_WRITE permission,
 * so a forged post from a user without permission is rejected server-side. On failure the caller
 * reverts optimistically and surfaces `errorMessage`.
 */
export const action = async (
  args: Route.ActionArgs,
): Promise<AgentModelFavoriteActionResult> => {
  const formData = await args.request.formData();
  const driver = String(formData.get('driver') ?? '');
  const model = String(formData.get('model') ?? '');
  const favorite = formData.get('favorite') === 'true';

  try {
    const data = await executeGraphqlWithAuth(
      args.request,
      SetAgentModelFavoriteDocument,
      { driver, favorite, model },
    );
    return {
      driver: data.setAgentModelFavorite.driver,
      errorMessage: null,
      favorite: data.setAgentModelFavorite.favorite,
      model: data.setAgentModelFavorite.model,
    };
  } catch (error) {
    // Report the pre-toggle state so the optimistic UI can revert.
    return {
      driver,
      errorMessage:
        error instanceof Error ? error.message : 'Failed to update the model.',
      favorite: !favorite,
      model,
    };
  }
};
