import { toErrorMessageOr } from '@openthrottle/nodejs-utils';
import {
  executeGraphqlWithAuth,
  parseFormData,
} from '@openthrottle/react-router-graphql';
import { z } from 'zod/v3';

import type { Route } from '@/app/routes/+types/settings.keys';
import {
  CreateServiceAccountCredentialDocument,
  RevokeServiceAccountCredentialDocument,
} from '~/__generated__/graphql';
import { CreateServiceAccountCredentialInputSchema } from '~/__generated__/schemas';
import type { SettingsKeysActionData } from '~/routing/settings/utils/settings-keys-action';
import { parseExpiresAtFromFormData } from '~/routing/settings/utils/settings-keys-action';

export const createServiceAccountCredential = async (
  args: Route.ActionArgs,
  formData: FormData,
): Promise<SettingsKeysActionData> => {
  const parsed = parseFormData(
    formData,
    CreateServiceAccountCredentialInputSchema().omit({ expiresAt: true }),
    { labels: { serviceAccountId: 'Service account' }, strict: false },
  );
  if (!parsed.success) {
    return { error: parsed.error };
  }

  try {
    const data = await executeGraphqlWithAuth(
      args.request,
      CreateServiceAccountCredentialDocument,
      {
        input: {
          expiresAt:
            parseExpiresAtFromFormData(
              formData.get('expiresAt'),
            )?.toISOString() ?? null,
          label: parsed.data.label ?? null,
          serviceAccountId: parsed.data.serviceAccountId,
        },
      },
    );

    const result = data.createServiceAccountCredential;
    if (!result?.token || !result.credential) {
      return { error: 'Failed to create credential.' };
    }

    return {
      credential: result.credential,
      intent: 'createCredential',
      token: result.token,
    };
  } catch (error) {
    return { error: toErrorMessageOr(error, 'Failed to create credential.') };
  }
};

export const revokeServiceAccountCredential = async (
  args: Route.ActionArgs,
  formData: FormData,
): Promise<SettingsKeysActionData> => {
  const parsed = parseFormData(
    formData,
    z.object({ credentialId: z.string().min(1) }),
    { strict: false },
  );
  if (!parsed.success) {
    return { error: parsed.error };
  }

  try {
    await executeGraphqlWithAuth(
      args.request,
      RevokeServiceAccountCredentialDocument,
      { credentialId: parsed.data.credentialId },
    );
    return { ok: true };
  } catch (error) {
    return { error: toErrorMessageOr(error, 'Failed to revoke credential.') };
  }
};
