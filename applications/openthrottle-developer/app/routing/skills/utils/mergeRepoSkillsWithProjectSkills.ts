/**
 * @description Merge of `projectSkills` GraphQL rows with disk-discovered skill
 * entries. Disk entries stay the primary list (order, summary, path); a matching
 * GraphQL row (keyed by slug) wins for `disableModelInvocation`, `tags`,
 * `outcomeTelemetry`, and —
 * when it carries a recognized value — `source`/`sourceUrl`. GraphQL slugs that
 * are absent from disk are appended as orphan rows so the UI can suggest remove.
 * When the GraphQL result is empty — a DB that has not been migrated/ingested —
 * disk entries pass through unchanged. See
 * docs/monorepo/skill-availability-design.md ("Surfacing").
 */

import type { SkillOutcomeTelemetry } from '@openthrottle/openthrottle-skills';

import type { RepoSkillEntry } from '~/routing/agents/data/repo-skills-registry';

/**
 * @description A per-project skill row from the `projectSkills` query, narrowed to the fields
 * the merge overlays. `staticDisableModelInvocation` is the server's tri-state
 * (`null` = frontmatter omits the key).
 */
export interface ProjectSkillFlagRow {
  /**
   * Ingested frontmatter description; `null` when the ingested row omits it.
   * Used only by the deployed-app fallback in the `/skills/autocomplete` route
   * when filesystem discovery is unavailable (no local checkout). The disk-first
   * merge does not read it — disk `summary` wins there.
   */
  readonly description?: string | null;
  /**
   * When ingest last found this slug missing from disk. Present on DB-only
   * orphan rows; `null`/`undefined` while the skill is still on disk.
   */
  readonly orphanedAt?: Date | string | null;
  readonly slug: string;
  /**
   * Ingested provenance (`openthrottle` | `external`); any other/absent value
   * leaves the disk-parsed source in place.
   */
  readonly source?: string;
  /** Ingested origin URL; `null` when the ingested frontmatter omitted it. */
  readonly sourceUrl?: string | null;
  readonly staticDisableModelInvocation?: boolean | null;
  /**
   * Ingested `metadata.outcome-telemetry` (`'none'` = reports no outcome on
   * purpose); `null` when the skill does not opt out. Any unrecognized value
   * reads as not opted out.
   */
  readonly staticOutcomeTelemetry?: string | null;
  readonly tags: readonly string[];
}

/**
 * @description Narrows the wire string to the known opt-out. Checked inline
 * rather than against `SKILL_OUTCOME_TELEMETRY`, whose package barrel also
 * carries Node-only disk code this client-reachable module must not import.
 */
const toOutcomeTelemetry = (
  value: string | null | undefined,
): SkillOutcomeTelemetry | undefined => {
  return value === 'none' ? value : undefined;
};

export const mergeRepoSkillsWithProjectSkills = (
  entries: readonly RepoSkillEntry[],
  projectSkills: readonly ProjectSkillFlagRow[],
): readonly RepoSkillEntry[] => {
  if (projectSkills.length === 0) {
    return entries;
  }

  const bySlug = new Map<string, ProjectSkillFlagRow>(
    projectSkills.map((row) => [row.slug, row]),
  );

  const mergedDisk = entries.map((entry): RepoSkillEntry => {
    const row = bySlug.get(entry.slug);
    if (row === undefined) {
      return entry;
    }

    // The ingested row wins for provenance when it carries a recognized
    // value; the disk-parsed source stays otherwise. The `row.source` checks
    // stay inline so TypeScript narrows the string to the `SkillSource` union.
    //
    // Two values is still the whole enum, custom tier notwithstanding: `custom`
    // is a local overlay (`isCustom`), never a `SkillSource`, so a repo-authored
    // skill arrives here as `external` on the wire exactly like a personal one.
    // Do not "fix" this narrowing by adding a third arm — widening the enum is
    // a schema change, a migration and an ingest change, not a client edit.
    const merged: RepoSkillEntry = {
      ...entry,
      disableModelInvocation: row.staticDisableModelInvocation ?? undefined,
      orphanedAt: undefined,
      outcomeTelemetry: toOutcomeTelemetry(row.staticOutcomeTelemetry),
      tags: row.tags,
    };

    if (row.source === 'external' || row.source === 'openthrottle') {
      return {
        ...merged,
        source: row.source,
        sourceUrl: row.sourceUrl ?? undefined,
      };
    }

    return merged;
  });

  const diskSlugs = new Set(entries.map((entry) => entry.slug));
  const orphans = projectSkills
    .filter((row) => !diskSlugs.has(row.slug))
    .map(toOrphanEntry)
    .sort((left, right) => left.slug.localeCompare(right.slug));

  return orphans.length === 0 ? mergedDisk : [...mergedDisk, ...orphans];
};

const toOrphanEntry = (row: ProjectSkillFlagRow): RepoSkillEntry => {
  return {
    disableModelInvocation: row.staticDisableModelInvocation ?? undefined,
    layout: 'agents',
    orphanedAt: row.orphanedAt ?? new Date(0),
    outcomeTelemetry: toOutcomeTelemetry(row.staticOutcomeTelemetry),
    repoRelativePath: '',
    slug: row.slug,
    source: row.source === 'openthrottle' ? 'openthrottle' : 'external',
    sourceUrl: row.sourceUrl ?? undefined,
    summary: row.description ?? '',
    tags: row.tags,
  };
};
