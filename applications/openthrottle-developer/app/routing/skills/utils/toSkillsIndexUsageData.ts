/**
 * @description Maps the deferred aggregate `skillUsage` query into the
 * discriminated `SkillsIndexUsageData` prop the /skills index usage sections
 * consume. Hoisted out of the route module per the route primitive shape (R3)
 * so it is discoverable and independently testable. Mirrors
 * `toSkillDetailUsageData` for the single-skill detail card.
 */

import type { UsageSkillUsageReportFragment } from '~/__generated__/graphql';
import type { SkillsIndexUsageData } from '~/routing/skills/types';

/** @description Map the deferred aggregate usage query → the sections' discriminated prop. */
export const toSkillsIndexUsageData = (
  skillUsage: UsageSkillUsageReportFragment,
): SkillsIndexUsageData => {
  return {
    available: true,
    byDay: skillUsage.byDay.map((day) => ({
      date: day.date,
      injectedCount: day.injectedCount,
      oursCount: day.oursCount,
      personalCount: day.personalCount,
      thirdPartyCount: day.thirdPartyCount,
      totalCount: day.totalCount,
    })),
    bySkill: skillUsage.bySkill,
  };
};
