/**
 * @description Activity tool handlers + schemas: get_activity_by_date, get_last_activity. Wired up via the shared `developerMcpToolDefinitions` registry and the Nest surface.
 * Uses GraphQL only (activityByDate, activityByDateRange, lastActivity).
 */

import { executeGraphqlWithAuth } from '@openthrottle/nodejs-graphql';
import type { z } from 'zod';

import type {
  ActivityByDateFragment,
  LastActivityFragment,
} from '../__generated__/graphql.js';
import {
  GetActivityByDateDocument,
  GetLastActivityDocument,
} from '../__generated__/graphql.js';
import {
  ActivityByDateInputSchema,
  LastActivityInputSchema,
} from '../__generated__/schemas.ts';
import type { GenericResult } from '../types/index.ts';
import { invalidArgsContent } from '../utils/errors.ts';
import { getAuthToken } from '../utils/getAuthToken.ts';
import { runTool } from '../utils/runTool.ts';

type GetActivityByDateResult = GenericResult<{
  activity: ActivityByDateFragment;
}>;

type GetLastActivityResult = GenericResult<{
  result: LastActivityFragment | null | undefined;
}>;

function toLinesOrNone<TItem>(
  items: readonly TItem[],
  toLine: (item: TItem) => string,
): string[] {
  if (items.length === 0) {
    return ['  (none)'];
  }

  return items.map(toLine);
}

/**
 * @description The registered (advertised) schema: a plain strict object, so `tools/list` publishes `date` and
 * `daysBack`. Never register the refined {@link getActivityByDateArgs} instead — a zod v3 `.refine()` returns a
 * ZodEffects, which the MCP SDK serializes as `properties: {}`, hiding both arguments from every client.
 */
export const getActivityByDateToolParameters =
  ActivityByDateInputSchema().strict();

/** @description Exactly one of date (YYYY-MM-DD) or daysBack (1–365); enforced in the handler. */
const getActivityByDateArgs = getActivityByDateToolParameters.refine(
  (data) => {
    const hasDate = data.date != null && data.date !== '';
    const hasDaysBack = data.daysBack != null;
    return hasDate !== hasDaysBack;
  },
  { message: 'Provide exactly one of date (YYYY-MM-DD) or daysBack (1–365)' },
);

export const getLastActivityToolParameters = LastActivityInputSchema().strict();

export const getActivityByDateToolDescription = `Fetch activity (commits, plan output chunks, tasks updated) for "worked on / shipped on X date or X days ago" answers. Provide either date (YYYY-MM-DD) for that day, or daysBack (1–365) for the last N days. Uses the work ledger (git_commit artifacts), plan_output_stream, and task updated_at.`;

export const getLastActivityToolDescription = `Answer "What was the last thing we did for <plan> or <task>?" Returns the single most recent activity: last commit (work-ledger git_commit artifact), last plan output chunk, or last task update. Provide planId; optionally taskId to scope to that task.`;

export async function getActivityByDateToolHandler(
  args: z.infer<typeof getActivityByDateToolParameters>,
): Promise<GetActivityByDateResult> {
  const parsed = getActivityByDateArgs.safeParse(args);
  if (!parsed.success) {
    return invalidArgsContent(parsed.error);
  }

  return runTool<{ activity: ActivityByDateFragment }>(
    'get_activity_by_date',
    async () => {
      const token = getAuthToken();
      const result = await executeGraphqlWithAuth(
        token,
        GetActivityByDateDocument,
        {
          input: parsed.data,
        },
      );

      const activity = result?.activityByDate;
      if (!activity) return null;

      const lines: string[] = [
        `Activity (totalCount: ${activity.totalCount}, hasNext: ${activity.hasNext}):`,
        '',
        `Commits (${activity.commits.length}):`,
        ...toLinesOrNone(activity.commits, (c) => {
          return `  ${c.createdAt} | ${c.planTitle}${c.taskTitle ? ` / ${c.taskTitle}` : ''} | ${c.repo} ${c.sha.slice(0, 7)} | ${c.message ?? '(no message)'}`;
        }),
        '',
        `Plan output chunks (${activity.outputChunks.length}):`,
        ...toLinesOrNone(activity.outputChunks, (o) => {
          return `  ${o.createdAt} | ${o.planTitle} | ${o.content.slice(0, 80)}${o.content.length > 80 ? '…' : ''}`;
        }),
        '',
        `Tasks updated (${activity.tasksUpdated.length}):`,
        ...toLinesOrNone(activity.tasksUpdated, (t) => {
          return `  ${t.updatedAt} | ${t.planTitle} | ${t.title} → ${t.status}`;
        }),
      ];

      const text = lines.join('\n');

      return { structuredContent: { activity }, text };
    },
  );
}

export async function getLastActivityToolHandler(
  args: z.infer<typeof getLastActivityToolParameters>,
): Promise<GetLastActivityResult> {
  const parsed = getLastActivityToolParameters.safeParse(args);
  if (!parsed.success) {
    return invalidArgsContent(parsed.error);
  }

  return runTool<{ result: LastActivityFragment | null | undefined }>(
    'get_last_activity',
    async () => {
      const token = getAuthToken();
      const result = await executeGraphqlWithAuth(
        token,
        GetLastActivityDocument,
        {
          input: {
            planId: parsed.data.planId,
            taskId: parsed.data.taskId ?? null,
          },
        },
      );

      const last = result?.lastActivity ?? null;
      const noActivityText = 'No activity found for this plan or task.';
      const text =
        last === null ? noActivityText : JSON.stringify(last, null, 2);

      return { structuredContent: { result: last }, text };
    },
  );
}
