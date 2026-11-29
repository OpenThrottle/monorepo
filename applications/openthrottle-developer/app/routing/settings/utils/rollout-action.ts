/**
 * @description Form-data parsers for the rollout (feature-flag) settings routes.
 */

/** @description Comma-separated role names → trimmed, de-duped, non-empty list. */
export const parseRolloutTargetRoles = (
  value: FormDataEntryValue | null,
): string[] => {
  if (typeof value !== 'string') return [];
  const roles = value
    .split(',')
    .map((role) => role.trim())
    .filter((role) => role.length > 0);
  return Array.from(new Set(roles));
};

/** @description Render a role-name list back into the comma-separated input value. */
export const formatRolloutTargetRoles = (roles: readonly string[]): string => {
  return roles.join(', ');
};

/** @description Path to a rollout flag's detail page (`/settings/rollout/:flagId`). */
export const rolloutFlagDetailPath = (flagId: string): string => {
  return `/settings/rollout/${flagId}`;
};
