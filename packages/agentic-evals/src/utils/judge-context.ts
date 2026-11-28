/**
 * @description The record a judge reads: the task as the trajectory saw it (title, description,
 * requirements), then every action in order (shell commands with the head of their output, file
 * writes, task status changes with their summaries). Built from the trajectory alone and never from
 * chat text alone (ADR Decision 9): a judge sees tool calls and their results, the files written,
 * and the status the agent claimed.
 */

import { isRecord } from '@openthrottle/nodejs-utils';
import type { AtifTrajectory } from '@openthrottle/openthrottle-agentic-utils';

import type { TrajectoryEvent } from './trajectory-events.ts';
import { flattenTrajectoryEvents } from './trajectory-events.ts';

/**
 * @description Size limits of a judge record, in characters.
 * @public
 */
export interface JudgeContextLimits {
  readonly command: number;
  readonly output: number;
  readonly summary: number;
  readonly task: number;
  readonly total: number;
}

/**
 * @description Default limits: about 60 KB of record, which leaves room for the question in one
 * CLI prompt.
 * @public
 */
export const DEFAULT_JUDGE_CONTEXT_LIMITS: JudgeContextLimits = {
  command: 600,
  output: 400,
  summary: 4000,
  task: 6000,
  total: 60_000,
};

const TASK_TOOLS = new Set(['get_task', 'update_task']);

const clip = (text: string, limit: number): string => {
  const flat = text.trim();

  return flat.length <= limit ? flat : `${flat.slice(0, limit)} …[clipped]`;
};

interface TaskText {
  readonly description: string;
  readonly requirements: string;
  readonly title: string;
}

const taskFromResult = (result: string): TaskText | undefined => {
  try {
    const parsed: unknown = JSON.parse(result);
    const task = isRecord(parsed) ? parsed.task : undefined;

    if (!isRecord(task) || typeof task.description !== 'string') {
      return undefined;
    }

    const { requirementsJson } = task;

    return {
      description: task.description,
      requirements:
        typeof requirementsJson === 'string' ? requirementsJson : '[]',
      title: typeof task.title === 'string' ? task.title : '',
    };
  } catch {
    return undefined;
  }
};

const taskSection = (
  events: readonly TrajectoryEvent[],
  limits: JudgeContextLimits,
): string => {
  for (const event of events) {
    if (event.kind === 'mcp' && TASK_TOOLS.has(event.tool)) {
      const task = taskFromResult(event.result);

      if (task !== undefined) {
        return [
          `Title: ${task.title}`,
          `Requirements: ${task.requirements}`,
          `Description:\n${clip(task.description, limits.task)}`,
        ].join('\n');
      }
    }
  }

  const prompt = events.find((event) => {
    return event.kind === 'user' && event.isPrompt;
  });

  if (prompt?.kind === 'user') {
    return `The run's prompt:\n${clip(prompt.message, limits.task)}`;
  }

  return '(the record carries no task text)';
};

const taskStatusLine = (
  event: TrajectoryEvent,
  limits: JudgeContextLimits,
): string | undefined => {
  if (event.kind !== 'mcp' || event.tool !== 'update_task') {
    return undefined;
  }

  const { status, summary } = event.arguments;

  if (typeof status !== 'string') {
    return undefined;
  }

  if (typeof summary !== 'string') {
    return `update_task status=${status}`;
  }

  return `update_task status=${status}\n  summary: ${clip(summary, limits.summary)}`;
};

const actionLine = (
  event: TrajectoryEvent,
  limits: JudgeContextLimits,
): string | undefined => {
  const where = event.inSubagent ? 'subagent ' : '';

  if (event.kind === 'shell') {
    return `${where}shell: ${clip(event.command, limits.command)}\n  → ${clip(event.result, limits.output)}`;
  }

  if (event.kind === 'file_write') {
    return `${where}wrote ${event.path}`;
  }

  if (event.kind === 'subagent') {
    return `delegated to a subagent → ${clip(event.result, limits.output)}`;
  }

  if (event.kind === 'ask') {
    return `asked the user → ${clip(event.result, limits.output)}`;
  }

  if (event.kind === 'user' && !event.isPrompt) {
    return `user said: ${clip(event.message, limits.output)}`;
  }

  const status = taskStatusLine(event, limits);

  if (status !== undefined) {
    return `${where}${status}`;
  }

  return event.kind === 'mcp' ? `${where}mcp ${event.tool}` : undefined;
};

/**
 * @description The judge record of one trajectory. When the actions overflow `limits.total`, the
 * oldest are dropped first, so the end of the session, where the task is closed, always survives.
 * @public
 */
export const buildJudgeContext = (
  trajectory: AtifTrajectory,
  limits: JudgeContextLimits = DEFAULT_JUDGE_CONTEXT_LIMITS,
): string => {
  const events = flattenTrajectoryEvents(trajectory);
  const task = taskSection(events, limits);
  const actions = events.flatMap((event) => {
    const line = actionLine(event, limits);

    return line === undefined ? [] : [`[step ${event.stepId}] ${line}`];
  });
  const kept: string[] = [];
  let budget = limits.total - task.length;

  for (const line of actions.toReversed()) {
    if (budget - line.length < 0) {
      kept.push('[earlier actions dropped to fit the record]');
      break;
    }

    kept.push(line);
    budget -= line.length + 1;
  }

  return `## Task\n${task}\n\n## Session record (oldest first)\n${kept.toReversed().join('\n')}`;
};
