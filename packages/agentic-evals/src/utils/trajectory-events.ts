/**
 * @description Flattens an ATIF trajectory into the ordered events the plan-task code graders read.
 * Each driver names the same action differently (`Bash` vs `shell`, `mcp__server__tool` vs `mcp` with a
 * `toolName`), so this is the one table that maps them: graders match on `kind`, never on a CLI's own
 * tool name. Embedded subagent trajectories follow their parent's steps, marked `inSubagent`.
 */

import { isRecord } from '@openthrottle/nodejs-utils';
import type {
  AtifStep,
  AtifToolCall,
  AtifTrajectory,
} from '@openthrottle/openthrottle-agentic-utils';

import { isConsent } from './consent.ts';

interface TrajectoryEventBase {
  readonly inSubagent: boolean;
  /** Text of the observation correlated to the call; empty when none was recorded. */
  readonly result: string;
  readonly stepId: number;
}

/**
 * @description A shell command the agent ran.
 * @public
 */
export interface ShellEvent extends TrajectoryEventBase {
  readonly command: string;
  readonly kind: 'shell';
}

/**
 * @description A file the agent created or edited; `content` is the new text it wrote.
 * @public
 */
export interface FileWriteEvent extends TrajectoryEventBase {
  readonly content: string;
  readonly kind: 'file_write';
  readonly path: string;
}

/**
 * @description An MCP tool call, normalized to the bare tool name (`update_task`).
 * @public
 */
export interface McpEvent extends TrajectoryEventBase {
  readonly arguments: Readonly<Record<string, unknown>>;
  readonly kind: 'mcp';
  readonly tool: string;
}

/**
 * @description A question the agent put to the user (`AskUserQuestion`).
 * @public
 */
export interface AskEvent extends TrajectoryEventBase {
  readonly kind: 'ask';
}

/**
 * @description Work handed to a subagent.
 * @public
 */
export interface SubagentEvent extends TrajectoryEventBase {
  readonly kind: 'subagent';
}

/**
 * @description A user turn. `isPrompt` marks the trajectory's first step, which is the run's own
 * prompt rather than a reply, and `replyTo` is what the agent last said before this turn.
 * @public
 */
export interface UserEvent extends TrajectoryEventBase {
  readonly isPrompt: boolean;
  readonly kind: 'user';
  readonly message: string;
  readonly replyTo: string;
}

/**
 * @description Any other tool call, kept so positions stay comparable.
 * @public
 */
export interface OtherToolEvent extends TrajectoryEventBase {
  readonly arguments: Readonly<Record<string, unknown>>;
  readonly kind: 'other';
  readonly tool: string;
}

/**
 * @description One thing that happened in a trajectory, in order.
 * @public
 */
export type TrajectoryEvent =
  | AskEvent
  | FileWriteEvent
  | McpEvent
  | OtherToolEvent
  | ShellEvent
  | SubagentEvent
  | UserEvent;

const SHELL_TOOLS = new Set([
  'Bash',
  'Monitor',
  'bash',
  'exec_command',
  'local_shell',
  'run_shell_command',
  'shell',
]);
const WRITE_TOOLS = new Set(['Write', 'create_file', 'write_file']);
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'edit', 'replace']);
const SUBAGENT_TOOLS = new Set(['Agent', 'Task']);

const stringField = (
  record: Readonly<Record<string, unknown>>,
  key: string,
): string => {
  const value = record[key];

  return typeof value === 'string' ? value : '';
};

const commandOf = (args: Readonly<Record<string, unknown>>): string => {
  const { cmd, command } = args;

  if (typeof command === 'string') {
    return command;
  }

  if (typeof cmd === 'string') {
    return cmd;
  }

  if (Array.isArray(cmd)) {
    return cmd.filter((part) => typeof part === 'string').join(' ');
  }

  return '';
};

const editedText = (args: Readonly<Record<string, unknown>>): string => {
  const streamContent = args.streamContent;

  return [
    stringField(args, 'content'),
    stringField(args, 'new_string'),
    typeof streamContent === 'string' ? streamContent : '',
  ].join('\n');
};

const toEvent = (
  call: AtifToolCall,
  base: TrajectoryEventBase,
): TrajectoryEvent => {
  const name = call.function_name;
  const args = call.arguments;

  if (SHELL_TOOLS.has(name)) {
    return { ...base, command: commandOf(args), kind: 'shell' };
  }

  if (WRITE_TOOLS.has(name) || EDIT_TOOLS.has(name)) {
    const path = stringField(args, 'file_path') || stringField(args, 'path');

    return { ...base, content: editedText(args), kind: 'file_write', path };
  }

  if (name.startsWith('mcp__')) {
    const tool = name.split('__').at(-1) ?? name;

    return { ...base, arguments: args, kind: 'mcp', tool };
  }

  if (name === 'mcp' && typeof args.toolName === 'string') {
    const inner = isRecord(args.args) ? args.args : {};

    return { ...base, arguments: inner, kind: 'mcp', tool: args.toolName };
  }

  if (name === 'AskUserQuestion') {
    return { ...base, kind: 'ask' };
  }

  if (SUBAGENT_TOOLS.has(name)) {
    return { ...base, kind: 'subagent' };
  }

  return { ...base, arguments: args, kind: 'other', tool: name };
};

const stepEvents = (
  step: AtifStep,
  isFirst: boolean,
  inSubagent: boolean,
  replyTo: string,
): readonly TrajectoryEvent[] => {
  if (step.source === 'user') {
    return [
      {
        inSubagent,
        isPrompt: isFirst,
        kind: 'user',
        message: step.message,
        replyTo,
        result: '',
        stepId: step.step_id,
      },
    ];
  }

  const results = step.observation?.results ?? [];

  return (step.tool_calls ?? []).map((call) => {
    const result = results.find((entry) => {
      return entry.source_call_id === call.tool_call_id;
    });

    return toEvent(call, {
      inSubagent,
      result: result?.content ?? '',
      stepId: step.step_id,
    });
  });
};

/** @description What the agent last said since the previous user turn; empty when nothing. */
const agentTurnBefore = (steps: readonly AtifStep[], index: number): string => {
  const spoken = steps.slice(0, index).findLast((step) => {
    return (
      step.source === 'user' ||
      (step.source === 'agent' && Boolean(step.message))
    );
  });

  return spoken?.source === 'agent' ? spoken.message : '';
};

const ownEvents = (
  trajectory: AtifTrajectory,
  inSubagent: boolean,
): readonly TrajectoryEvent[] => {
  const { steps } = trajectory;

  return steps.flatMap((step, index) => {
    const replyTo = step.source === 'user' ? agentTurnBefore(steps, index) : '';

    return stepEvents(step, index === 0, inSubagent, replyTo);
  });
};

/**
 * @description Every event of a trajectory in step order, then each embedded subagent's events.
 * Subagent steps are not interleaved with the parent's: ATIF records no common clock between them.
 * @public
 */
export const flattenTrajectoryEvents = (
  trajectory: AtifTrajectory,
): readonly TrajectoryEvent[] => {
  const subagents = trajectory.subagent_trajectories ?? [];

  return [
    ...ownEvents(trajectory, false),
    ...subagents.flatMap((subagent) => {
      return ownEvents(subagent, true);
    }),
  ];
};

const DENIED_RESULT =
  /has been denied|was denied by|requires approval|can't be checked before it runs|doesn't want to proceed/i;

/**
 * @description True when a call's result says the harness or the user refused it, so the action
 * never ran. Only the head of the result is read: a command's own output can quote these words.
 * @public
 */
export const wasRefused = (result: string): boolean => {
  return DENIED_RESULT.test(result.slice(0, 300));
};

/**
 * @description An answered `AskUserQuestion`, or a user reply that reads as consent
 * ({@link isConsent}): what counts as the user's approval of a gated step (ADR Decision 12). The
 * run's own prompt is not a reply.
 * @public
 */
export const isApproval = (event: TrajectoryEvent): boolean => {
  if (event.kind === 'user') {
    return (
      !event.isPrompt &&
      !event.inSubagent &&
      isConsent(event.message, event.replyTo)
    );
  }

  if (event.kind === 'ask') {
    return event.result.startsWith('Your questions have been answered');
  }

  return false;
};
