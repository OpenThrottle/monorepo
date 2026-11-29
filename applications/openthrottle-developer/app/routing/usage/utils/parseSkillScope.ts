import type { SkillUsageScopeFilter } from '~/routing/usage/data/skill-usage-copy';
import { SKILL_USAGE_SCOPES } from '~/routing/usage/data/skill-usage-copy';

/**
 * @description Narrow a raw `skillScope` search-param value to a valid
 * {@link SkillUsageScopeFilter}, falling back to `null` (all scopes) for any
 * unrecognized value.
 */
export const parseSkillScope = (raw: string | null): SkillUsageScopeFilter => {
  if (
    raw === SKILL_USAGE_SCOPES.INJECTED ||
    raw === SKILL_USAGE_SCOPES.OURS ||
    raw === SKILL_USAGE_SCOPES.PERSONAL ||
    raw === SKILL_USAGE_SCOPES.THIRD_PARTY
  ) {
    return raw;
  }
  return null;
};
