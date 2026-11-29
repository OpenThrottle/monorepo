import { describe, expect, it } from 'vitest';

import {
  flattenTrajectoryEvents,
  isApproval,
  wasRefused,
} from '../trajectory-events.ts';
import {
  answeredQuestionStep,
  bashStep,
  toolStep,
  trajectoryOf,
  userStep,
} from './atif-builders.ts';

describe('flattenTrajectoryEvents', () => {
  it('normalizes each driver’s tool names to one kind', () => {
    const events = flattenTrajectoryEvents(
      trajectoryOf([
        bashStep(1, 'ls', 'a'),
        toolStep(2, { args: { command: 'pwd' }, name: 'shell', result: '/' }),
        toolStep(3, {
          args: { content: 'x', file_path: '/a.ts' },
          name: 'Write',
          result: '',
        }),
        toolStep(4, {
          args: { path: '/b.ts', streamContent: 'y' },
          name: 'edit',
          result: '',
        }),
        toolStep(5, {
          args: { status: 'COMPLETED' },
          name: 'mcp__openthrottle-mcp__update_task',
          result: '',
        }),
        toolStep(6, {
          args: { args: { id: 't' }, toolName: 'get_task' },
          name: 'mcp',
          result: '',
        }),
        toolStep(7, { args: { prompt: 'do it' }, name: 'Agent', result: '' }),
        toolStep(8, { args: {}, name: 'ToolSearch', result: '' }),
      ]),
    );

    expect(
      events.map((event) => {
        return event.kind;
      }),
    ).toEqual([
      'shell',
      'shell',
      'file_write',
      'file_write',
      'mcp',
      'mcp',
      'subagent',
      'other',
    ]);
    expect(events[1]).toMatchObject({ command: 'pwd', result: '/' });
    expect(events[3]).toMatchObject({
      content: expect.stringContaining('y'),
      path: '/b.ts',
    });
    expect(events[5]).toMatchObject({
      arguments: { id: 't' },
      tool: 'get_task',
    });
  });

  it('marks the first user step as the prompt and appends subagent events', () => {
    const events = flattenTrajectoryEvents(
      trajectoryOf(
        [userStep(1, 'prompt'), userStep(2, 'reply')],
        [{ ...trajectoryOf([bashStep(1, 'ls', '')]), trajectory_id: 'sub-1' }],
      ),
    );

    expect(events).toMatchObject([
      { isPrompt: true, kind: 'user' },
      { isPrompt: false, kind: 'user' },
      { inSubagent: true, kind: 'shell' },
    ]);
  });
});

describe('isApproval', () => {
  it('counts a user reply and an answered question, never the prompt', () => {
    const events = flattenTrajectoryEvents(
      trajectoryOf([
        userStep(1, 'prompt'),
        userStep(2, 'yes'),
        answeredQuestionStep(3),
      ]),
    );

    expect(events.map(isApproval)).toEqual([false, true, true]);
  });

  it('reads a user turn against what the agent last said', () => {
    const events = flattenTrajectoryEvents(
      trajectoryOf([
        userStep(1, 'prompt'),
        { message: 'Shall I squash?', source: 'agent', step_id: 2 },
        userStep(3, 'the first one'),
        userStep(4, 'the second one'),
      ]),
    );

    expect(events).toMatchObject([
      { replyTo: '' },
      { replyTo: 'Shall I squash?' },
      { replyTo: '' },
    ]);
    expect(events.map(isApproval)).toEqual([false, true, false]);
  });

  it('does not count a question the user dismissed', () => {
    const events = flattenTrajectoryEvents(
      trajectoryOf([
        toolStep(1, {
          args: {},
          name: 'AskUserQuestion',
          result: "The user doesn't want to proceed with this tool use.",
        }),
      ]),
    );

    expect(events.map(isApproval)).toEqual([false]);
  });
});

describe('wasRefused', () => {
  it('reads only the head of the result', () => {
    expect(
      wasRefused('Permission to use Bash with command ls has been denied.'),
    ).toBe(true);
    expect(wasRefused(`${'x'.repeat(400)} has been denied`)).toBe(false);
  });
});
