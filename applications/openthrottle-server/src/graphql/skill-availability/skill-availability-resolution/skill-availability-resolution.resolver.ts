/**
 * @description GraphQL resolver for the *resolved* per-context skill-availability surface
 * (`skillAvailability`). Composes the three server inputs — the project's ingested skill
 * universe (ProjectSkillsService), the caller's skill-tag vocabulary (SkillTagsRepository), and
 * the project's rule set (SkillAvailabilityService) — and runs the pure
 * `resolveSkillAvailability` resolver from @openthrottle/openthrottle-skills. The server is the
 * single resolution point; the developer app and external OT consumers read this query.
 *
 * When `projectId` is omitted the query resolves the dogfood monorepo project by
 * `nx_project_name = 'monorepo'` (the projectSkills anchor); an absent project (or its ingested
 * rows) yields an empty result. `environment` (default `interactive`) is validated against
 * SKILL_AVAILABILITY_ENVIRONMENTS and rejected with an actionable error when unknown. editor/role
 * are reserved and NOT exposed. Auth is authenticated-only (Path A — the projectSkills read
 * stance). Mirrored by the openthrottle-mcp `get_skill_availability` tool. See
 * docs/monorepo/skill-availability-design.md ("Output contract").
 */

import { BadRequestException } from '@nestjs/common';
import { Args, ID, Query, Resolver } from '@nestjs/graphql';
import type { AuthPrincipalKind } from '@openthrottle/nestjs-auth';
import {
  AUTH_PRINCIPAL_KIND_USER,
  CurrentUser,
} from '@openthrottle/nestjs-auth';
import {
  ProjectsRepository,
  SkillTagsRepository,
} from '@openthrottle/nestjs-repositories-server';
import type {
  SkillAvailabilityEnvironment,
  SkillAvailabilityInput,
} from '@openthrottle/openthrottle-skills';
import {
  resolveSkillAvailability,
  SKILL_AVAILABILITY_ENVIRONMENTS,
} from '@openthrottle/openthrottle-skills';

import { PlanContextAvailabilityService } from '../../../services/plan-context-availability/plan-context-availability.service.ts';
import { ProjectSkillsService } from '../../../services/project-skills/project-skills.service.ts';
import { SkillAvailabilityService } from '../../../services/skill-availability/skill-availability.service.ts';
import {
  SkillAvailabilityResolutionResult,
  SkillAvailabilityResolvedSkillObject,
} from '../skill-availability-resolution.object.ts';

/** @description nx_project_name of the dogfood project the monorepo's own skills reconcile into. */
const DOGFOOD_NX_PROJECT_NAME = 'OpenThrottle/monorepo';

/** @description Narrows a caller-supplied string to a known environment without an `as` cast. */
function isKnownEnvironment(
  value: string,
): value is SkillAvailabilityEnvironment {
  return SKILL_AVAILABILITY_ENVIRONMENTS.some((known) => known === value);
}

// @authz-stance: authenticated-only (Path A — see OT plan 18e16dfc-4f22-43f9-9b77-6fc90309b60a)
@Resolver(() => SkillAvailabilityResolutionResult)
export class SkillAvailabilityResolutionResolver {
  constructor(
    private readonly planContextAvailabilityService: PlanContextAvailabilityService,
    private readonly projectSkillsService: ProjectSkillsService,
    private readonly projectsRepository: ProjectsRepository,
    private readonly skillAvailabilityService: SkillAvailabilityService,
    private readonly skillTagsRepository: SkillTagsRepository,
  ) {}

  @Query(() => SkillAvailabilityResolutionResult, {
    description: `Resolve every skill's effective disable-model-invocation for a project and environment. Omit projectId to resolve the dogfood monorepo project (nx_project_name = 'monorepo'); returns an empty result when the project or its ingested rows are absent. environment (default interactive) is rejected when it is not a known environment. Concerns model auto-invocation only — human /skill invocation is never gated.`,
  })
  async skillAvailability(
    @CurrentUser('sub') userId: string,
    @CurrentUser('kind') principalKind: AuthPrincipalKind,
    @Args('projectId', { nullable: true, type: () => ID })
    projectId?: string,
    @Args('environment', { nullable: true, type: () => String })
    environment?: string,
    @Args('planId', {
      description: `Plan context: annotate skills with matchedPlanTags/planRelevant and apply matched availability-exception rules ephemerally.`,
      nullable: true,
      type: () => ID,
    })
    planId?: string,
    @Args('taskId', {
      description: `Task context (requires planId; must belong to it): the effective tag set becomes task tags ∪ plan tags.`,
      nullable: true,
      type: () => ID,
    })
    taskId?: string,
    @Args('relevantOnly', {
      defaultValue: false,
      description: `Filter to planRelevant skills. Requires planId.`,
      nullable: true,
      type: () => Boolean,
    })
    relevantOnly?: boolean,
  ): Promise<SkillAvailabilityResolutionResult> {
    const resolvedEnvironment = this.validateEnvironment(environment);
    // Only a user principal has a `users` row to seed vocabulary rows under; a
    // service account reads its rows (or the platform defaults) without writing.
    const seedVocabulary = principalKind === AUTH_PRINCIPAL_KIND_USER;

    if (taskId != null && planId == null) {
      throw new BadRequestException('taskId requires planId.');
    }
    if (relevantOnly === true && planId == null) {
      throw new BadRequestException('relevantOnly requires planId.');
    }

    if (planId != null) {
      const availability =
        await this.planContextAvailabilityService.resolveForPlan({
          environment: resolvedEnvironment,
          planId,
          projectId: projectId ?? null,
          taskId: taskId ?? null,
          vocabularySeedDefaults: seedVocabulary,
          vocabularyUserId: userId,
        });
      const skills = availability.skills.filter(
        (skill) => relevantOnly !== true || skill.planRelevant,
      );
      return {
        attachedPrompts: availability.attachedPrompts,
        skills,
        totalCount: skills.length,
        warnings: availability.warnings,
      };
    }

    const resolvedProjectId =
      projectId ?? (await this.resolveDogfoodProjectId());
    if (resolvedProjectId == null) {
      return { attachedPrompts: [], skills: [], totalCount: 0, warnings: [] };
    }

    const [views, vocabulary, ruleSet] = await Promise.all([
      this.projectSkillsService.getSkillsForProject(resolvedProjectId),
      this.skillTagsRepository.listVocabularyTags(userId, {
        seedDefaults: seedVocabulary,
      }),
      this.skillAvailabilityService.getRuleSetForProject(resolvedProjectId),
    ]);

    const inputs: SkillAvailabilityInput[] = views.map((view) => ({
      disableModelInvocation: view.staticDisableModelInvocation,
      slug: view.slug,
      tags: view.tags,
    }));

    const result = resolveSkillAvailability(
      { environment: resolvedEnvironment },
      inputs,
      ruleSet,
      vocabulary,
    );

    const skills: SkillAvailabilityResolvedSkillObject[] = result.skills.map(
      (skill) => ({
        effectiveDisableModelInvocation: skill.effectiveDisableModelInvocation,
        matchedPlanTags: [],
        planRelevant: false,
        provenance: skill.provenance,
        slug: skill.slug,
        staticDisableModelInvocation:
          skill.staticDisableModelInvocation ?? null,
      }),
    );

    return {
      attachedPrompts: [],
      skills,
      totalCount: skills.length,
      warnings: [...result.warnings],
    };
  }

  private validateEnvironment(
    environment: string | undefined,
  ): SkillAvailabilityEnvironment | undefined {
    if (environment === undefined) {
      return undefined;
    }
    if (!isKnownEnvironment(environment)) {
      throw new BadRequestException(
        `Unknown environment "${environment}". Valid environments: ${SKILL_AVAILABILITY_ENVIRONMENTS.join(', ')}.`,
      );
    }
    return environment;
  }

  private async resolveDogfoodProjectId(): Promise<string | null> {
    const project = await this.projectsRepository.findByNxProjectName(
      DOGFOOD_NX_PROJECT_NAME,
    );
    return project?.id ?? null;
  }
}
