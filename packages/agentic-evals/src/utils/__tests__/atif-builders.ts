/**
 * @description Small builders for synthetic ATIF trajectories in the grader tests. Each step carries
 * one tool call and its result, modeled on the shapes real Claude Code and Cursor sessions record.
 */

import type {
  AtifStep,
  AtifTrajectory,
} from '@openthrottle/openthrottle-agentic-utils';

interface ToolStepInput {
  readonly args: Readonly<Record<string, unknown>>;
  readonly name: string;
  readonly result: string;
}

export const toolStep = (stepId: number, input: ToolStepInput): AtifStep => {
  const callId = `call-${stepId}`;

  return {
    message: '',
    observation: {
      results: [{ content: input.result, source_call_id: callId }],
    },
    source: 'agent',
    step_id: stepId,
    tool_calls: [
      {
        arguments: input.args,
        function_name: input.name,
        tool_call_id: callId,
      },
    ],
  };
};

export const bashStep = (
  stepId: number,
  command: string,
  result: string,
): AtifStep => {
  return toolStep(stepId, { args: { command }, name: 'Bash', result });
};

export const userStep = (stepId: number, message: string): AtifStep => {
  return { message, source: 'user', step_id: stepId };
};

export const answeredQuestionStep = (stepId: number): AtifStep => {
  return toolStep(stepId, {
    args: { questions: [{ question: 'OK to squash?' }] },
    name: 'AskUserQuestion',
    result: `Your questions have been answered: "OK to squash?"="Squash and open PR". You can now continue with these answers in mind.`,
  });
};

export const trajectoryOf = (
  steps: readonly AtifStep[],
  subagents: readonly AtifTrajectory[] = [],
): AtifTrajectory => {
  return {
    agent: { name: 'claude', version: 'test' },
    schema_version: 'ATIF-v1.8',
    steps,
    ...(subagents.length > 0 ? { subagent_trajectories: subagents } : {}),
  };
};
