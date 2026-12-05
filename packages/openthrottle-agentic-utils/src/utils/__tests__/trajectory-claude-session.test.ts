import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  buildClaudeSessionTrajectory,
  claudeSessionEventsToChunks,
  claudeSessionTaskOutcome,
  findClaudeSessionPlanRunId,
  findClaudeSessionSubagentIds,
  findClaudeSessionTaskSegments,
} from '../trajectory-claude-session.ts';
import { isAtifTrajectory } from '../trajectory-parse-atif.ts';

const FIXTURES = join(import.meta.dirname, 'fixtures');

// Pathological input for CodeQL js/polynomial-redos: the old regex takes about a
// minute on a run this long, well past the suite's test timeout.
const ATTACK_LENGTH = 200_000;

const eventsOf = (name: string): readonly unknown[] => {
  return readFileSync(join(FIXTURES, name), 'utf8')
    .split('\n')
    .filter((line) => {
      return line.trim() !== '';
    })
    .map((line): unknown => {
      return JSON.parse(line);
    });
};

const rangesOf = (
  segments: ReturnType<typeof findClaudeSessionTaskSegments>,
): readonly (readonly [string | null, number, number, boolean, string])[] => {
  return segments.map((segment) => {
    return [
      segment.taskId,
      segment.startIndex,
      segment.endIndex,
      segment.closed,
      segment.toolUseId,
    ];
  });
};

const session = eventsOf('claude-session.synthetic.jsonl');
const subagent = eventsOf('agent-abc123.synthetic.jsonl');
const [first, second] = findClaudeSessionTaskSegments(session);
const firstEvents = session.slice(first?.startIndex, first?.endIndex);

const buildFirst = () => {
  return buildClaudeSessionTrajectory({
    agentVersion: '2.1.317',
    openthrottle: { planRunId: 'run-1', taskId: 'task-1' },
    segmentEvents: firstEvents,
    subagents: [{ agentId: 'abc123', events: subagent }],
    taskId: 'task-1',
  });
};

describe('findClaudeSessionTaskSegments', () => {
  it('cuts the session into one segment per OpenThrottle task', () => {
    expect([first?.taskId, second?.taskId]).toEqual(['task-1', 'task-2']);
  });

  it('ends a completed task after its terminal update, before the next task', () => {
    expect(first).toMatchObject({
      closed: true,
      endIndex: second?.startIndex,
      planId: 'plan-1',
      toolUseId: 't-begin-1',
    });
  });

  it('leaves the last unfinished task open', () => {
    expect(second).toMatchObject({ closed: false, endIndex: session.length });
  });

  describe('a settle_plan_run call after an open task', () => {
    it('closes that task and keeps the settle inside its range', () => {
      const settle = {
        message: {
          content: [
            {
              id: 't-settle',
              input: { planRunId: 'run-1', status: 'COMPLETED' },
              name: 'mcp__openthrottle-mcp__settle_plan_run',
              type: 'tool_use',
            },
          ],
        },
        type: 'assistant',
      };
      const segments = findClaudeSessionTaskSegments([...session, settle]);
      const last = segments[segments.length - 1];

      expect(segments.map((segment) => segment.closed)).toEqual([true, true]);
      expect(last?.taskId).toBe('task-2');
      expect(last?.endIndex).toBeGreaterThan(session.length);
    });
  });

  describe('a session that never worked an OpenThrottle task', () => {
    it('has no segments, so nothing is ever uploaded', () => {
      expect(findClaudeSessionTaskSegments(session.slice(0, 3))).toEqual([]);
    });
  });

  describe('pre-work before the flip', () => {
    it('starts at claim_plan_messages and keeps the neighbour cancel poll out', () => {
      const events = eventsOf('pre-work-before-flip.synthetic.jsonl');
      const segments = findClaudeSessionTaskSegments(events);

      expect(rangesOf(segments)).toEqual([
        ['task-1', 3, 15, true, 't-begin-1'],
        [null, 15, 17, true, 't-runs'],
        ['task-2', 17, 24, false, 't-begin-2'],
      ]);
      expect(
        events
          .slice(segments[0]?.startIndex, segments[0]?.endIndex)
          .flatMap((event) => {
            return JSON.stringify(event);
          })
          .join(''),
      ).not.toContain('t-claim-2');
      expect(
        events
          .slice(segments[2]?.startIndex, segments[2]?.endIndex)
          .flatMap((event) => {
            return JSON.stringify(event);
          })
          .join(''),
      ).toContain('t-claim-2');
    });
  });

  describe('a flip with no begin_task_session', () => {
    it('still opens a segment and keys it on the IN_PROGRESS call', () => {
      const events = eventsOf('no-begin-task-session.synthetic.jsonl');
      const segments = findClaudeSessionTaskSegments(events);

      expect(rangesOf(segments)).toEqual([['task-1', 3, 9, true, 't-prog']]);
    });
  });

  describe('wrap-up after the last task', () => {
    it('emits a plan-level segment for post-task work', () => {
      const events = eventsOf('wrap-up-after-last.synthetic.jsonl');
      const segments = findClaudeSessionTaskSegments(events);

      expect(rangesOf(segments)).toEqual([
        ['task-1', 3, 9, true, 't-begin'],
        [null, 9, 13, false, 't-push'],
      ]);
    });
  });

  describe('a terminating settle', () => {
    it('keeps settle inside the plan-level wrap-up segment', () => {
      const events = eventsOf('terminating-settle.synthetic.jsonl');
      const segments = findClaudeSessionTaskSegments(events);

      expect(rangesOf(segments)).toEqual([
        ['task-1', 3, 7, true, 't-begin'],
        [null, 7, 9, true, 't-settle'],
      ]);
      expect(
        JSON.stringify(
          events.slice(segments[1]?.startIndex, segments[1]?.endIndex),
        ),
      ).toContain('settle_plan_run');
    });
  });

  describe('a task BLOCKED mid-run', () => {
    it('closes the segment at the BLOCKED update', () => {
      const events = eventsOf('blocked-mid-run.synthetic.jsonl');
      const segments = findClaudeSessionTaskSegments(events);

      expect(rangesOf(segments)).toEqual([['task-1', 3, 9, true, 't-begin']]);
      expect(claudeSessionTaskOutcome(events, 'task-1')).toBe('blocked');
    });
  });
});

describe('findClaudeSessionPlanRunId', () => {
  it('reads the run id from the register_plan_run result', () => {
    expect(findClaudeSessionPlanRunId(session)).toBe('run-1');
  });

  it('is undefined when the events hold no registration', () => {
    expect(findClaudeSessionPlanRunId(firstEvents)).toBeUndefined();
  });
});

describe('findClaudeSessionSubagentIds', () => {
  it('lists the subagents spawned in the segment', () => {
    expect(findClaudeSessionSubagentIds(firstEvents)).toEqual(['abc123']);
  });
});

describe('claudeSessionTaskOutcome', () => {
  it('reads the terminal update_task status for that task', () => {
    expect(claudeSessionTaskOutcome(firstEvents, 'task-1')).toBe('completed');
  });

  it('is unknown while the task has not ended', () => {
    expect(claudeSessionTaskOutcome(session, 'task-2')).toBe('unknown');
  });

  it('reads settle status for a plan-level segment', () => {
    const events = eventsOf('terminating-settle.synthetic.jsonl');
    const [, wrapUp] = findClaudeSessionTaskSegments(events);

    expect(
      claudeSessionTaskOutcome(
        events.slice(wrapUp?.startIndex, wrapUp?.endIndex),
        null,
      ),
    ).toBe('completed');
  });
});

describe('claudeSessionEventsToChunks', () => {
  it('counts usage once per request, not once per line', () => {
    const usage = claudeSessionEventsToChunks(firstEvents).filter((chunk) => {
      return chunk.kind === 'usage';
    });

    // r2, r3 (written as two lines), r4, r5, plus the inlined sidechain request: dropping sidechain
    // lines is the caller's job, because a subagent's own transcript is all sidechain lines.
    expect(usage).toHaveLength(5);
  });
});

describe('buildClaudeSessionTrajectory', () => {
  const record = buildFirst();
  const trajectory = record?.trajectory;
  const calls =
    trajectory?.steps.flatMap((step) => {
      return (step.tool_calls ?? []).map((call) => call.function_name);
    }) ?? [];

  it('builds a valid ATIF document', () => {
    expect(isAtifTrajectory(trajectory)).toBe(true);
  });

  it('records the task work in order', () => {
    expect(calls).toEqual([
      'mcp__openthrottle-mcp__begin_task_session',
      'Bash',
      'Agent',
      'mcp__openthrottle-mcp__update_task',
    ]);
  });

  it('ignores inlined sidechain lines', () => {
    expect(JSON.stringify(trajectory)).not.toContain('must be ignored');
  });

  it('points the spawning Agent result at its embedded subagent', () => {
    const results =
      trajectory?.steps.flatMap((step) => step.observation?.results ?? []) ??
      [];
    const spawning = results.find((result) => {
      return result.source_call_id === 't-agent';
    });

    expect(spawning?.subagent_trajectory_ref).toEqual({
      trajectory_id: 'abc123',
    });
    expect(
      results.filter((result) => result.subagent_trajectory_ref !== undefined),
    ).toHaveLength(1);
  });

  it('embeds the subagent with its own trajectory id', () => {
    const [embedded] = trajectory?.subagent_trajectories ?? [];
    const toolNames =
      embedded?.steps.flatMap((step) => {
        return (step.tool_calls ?? []).map((call) => {
          return call.function_name;
        });
      }) ?? [];

    expect(embedded?.trajectory_id).toBe('abc123');
    expect(toolNames).toContain('Read');
    expect(embedded?.steps[0]).toMatchObject({
      message: 'look',
      source: 'user',
    });
  });

  it('carries the run facts', () => {
    expect(record).toMatchObject({
      durationMs: 8000,
      model: 'claude-opus-5-5',
      outcome: 'completed',
      truncated: false,
    });
    expect(trajectory?.extra?.openthrottle).toMatchObject({
      planRunId: 'run-1',
      taskId: 'task-1',
    });
  });

  it('counts cache reads and writes into the prompt total', () => {
    const metrics = trajectory?.final_metrics;

    // r2 (10+200), r3 (20+300+50), r4 (5+400), r5 (5+500)
    expect(metrics?.total_prompt_tokens).toBe(210 + 370 + 405 + 505);
    expect(metrics?.total_cached_tokens).toBe(200 + 300 + 400 + 500);
  });

  describe('a segment with nothing in it', () => {
    it('builds nothing', () => {
      expect(
        buildClaudeSessionTrajectory({
          agentVersion: 'x',
          openthrottle: {},
          segmentEvents: [],
          subagents: [],
          taskId: 'task-1',
        }),
      ).toBeUndefined();
    });
  });

  describe('non-agent turns', () => {
    const nonAgentEvents = eventsOf('non-agent-turns.synthetic.jsonl');
    const nonAgentRecord = buildClaudeSessionTrajectory({
      agentVersion: '2.1.317',
      openthrottle: { planRunId: 'run-na', taskId: 'task-na' },
      segmentEvents: nonAgentEvents,
      subagents: [{ agentId: 'sub-xyz', events: subagent }],
      taskId: 'task-na',
    });
    const nonAgentSteps = nonAgentRecord?.trajectory.steps ?? [];
    const sources = nonAgentSteps.map((step) => {
      return step.source;
    });

    it('keeps user, system and agent steps in transcript order', () => {
      expect(sources).toEqual([
        'agent',
        'user',
        'agent',
        'system',
        'system',
        'system',
        'agent',
      ]);
    });

    it('records the user turn with its timestamp', () => {
      const userStep = nonAgentSteps.find((step) => {
        return step.source === 'user';
      });

      expect(userStep?.timestamp).toBe('2026-11-06T17:00:02.000Z');
      expect(userStep?.message).toContain('Please continue');
    });

    it('redacts secrets in user turns', () => {
      const userStep = nonAgentSteps.find((step) => {
        return step.source === 'user';
      });

      expect(userStep?.message).toContain('[REDACTED]');
      expect(userStep?.message).not.toContain('sk-abcdefghijklmnopqrstuvwxyz');
      expect(userStep?.message).not.toContain(
        'Bearer super-secret-token-value',
      );
    });

    it('links a hand-back step to the subagent trajectory id', () => {
      const handBack = nonAgentSteps.find((step) => {
        const extra = step.extra?.openthrottle;

        return (
          step.source === 'system' &&
          typeof extra === 'object' &&
          extra !== null &&
          'kind' in extra &&
          extra.kind === 'subagent_hand_back'
        );
      });

      expect(handBack?.timestamp).toBe('2026-11-06T17:00:05.000Z');
      expect(
        handBack?.observation?.results[0]?.subagent_trajectory_ref,
      ).toEqual({
        trajectory_id: 'sub-xyz',
      });
      expect(handBack?.extra?.openthrottle).toMatchObject({
        kind: 'subagent_hand_back',
        subagent_trajectory_id: 'sub-xyz',
      });
    });

    it('records background task completion as a system step', () => {
      const notification = nonAgentSteps.find((step) => {
        const extra = step.extra?.openthrottle;

        return (
          step.source === 'system' &&
          typeof extra === 'object' &&
          extra !== null &&
          'kind' in extra &&
          extra.kind === 'task_notification'
        );
      });

      expect(notification?.timestamp).toBe('2026-11-06T17:00:06.000Z');
      expect(notification?.message).toContain('Validate touched projects');
      expect(notification?.message).toContain('completed');
    });

    it('summarizes system reminders instead of emitting them raw', () => {
      const reminder = nonAgentSteps.find((step) => {
        const extra = step.extra?.openthrottle;

        return (
          step.source === 'system' &&
          typeof extra === 'object' &&
          extra !== null &&
          'kind' in extra &&
          extra.kind === 'system_reminder'
        );
      });

      expect(reminder?.message).toMatch(
        /System reminder: tools-used-before-summary/i,
      );
      expect(reminder?.message).not.toContain('<system-reminder>');
    });
  });
});

describe('system step messages', () => {
  const baseEvents = eventsOf('non-agent-turns.synthetic.jsonl');

  /**
   * @description The message of the `kind` system step built when the
   * `u-notif` user line carries `content` instead of its fixture text.
   */
  const systemMessageFor = (
    content: string,
    kind: 'system_reminder' | 'task_notification',
  ): string | undefined => {
    const events = baseEvents.map((event) => {
      if (
        typeof event !== 'object' ||
        event === null ||
        !('uuid' in event) ||
        event.uuid !== 'u-notif'
      ) {
        return event;
      }
      return { ...event, message: { content, role: 'user' } };
    });
    const steps =
      buildClaudeSessionTrajectory({
        agentVersion: '2.1.317',
        openthrottle: { planRunId: 'run-sys', taskId: 'task-na' },
        segmentEvents: events,
        subagents: [],
        taskId: 'task-na',
      })?.trajectory.steps ?? [];
    const step = steps.find((candidate) => {
      const extra = candidate.extra?.openthrottle;

      return (
        typeof extra === 'object' &&
        extra !== null &&
        'kind' in extra &&
        extra.kind === kind &&
        candidate.timestamp === '2026-11-06T17:00:06.000Z'
      );
    });

    return step?.message;
  };

  describe('a task notification', () => {
    it('joins the first summary and status, case-insensitively', () => {
      expect(
        systemMessageFor(
          '<task-notification><STATUS> failed </STATUS><Summary> Build </Summary><summary>later</summary></task-notification>',
          'task_notification',
        ),
      ).toBe('Build (failed)');
    });

    it('falls back when the summary is unclosed', () => {
      expect(
        systemMessageFor(
          '<task-notification><summary>never closed</task-notification>',
          'task_notification',
        ),
      ).toBe('Background task notification');
    });

    it('stays linear on many unclosed summary tags', () => {
      expect(
        systemMessageFor(
          `<task-notification>${'<summary>a'.repeat(ATTACK_LENGTH / 10)}`,
          'task_notification',
        ),
      ).toBe('Background task notification');
    });
  });

  describe('a system reminder', () => {
    it('names the first inner tag and its body', () => {
      expect(
        systemMessageFor(
          '<system-reminder>\n<Todo-State> 2 open </Todo-State>\n</system-reminder>',
          'system_reminder',
        ),
      ).toBe('System reminder: Todo-State (2 open)');
    });

    it('uses the whole text when the reminder is unclosed', () => {
      expect(
        systemMessageFor('<system-reminder><x-y>z</x-y>', 'system_reminder'),
      ).toBe('System reminder: system-reminder');
    });

    it('stays linear on many unclosed reminder tags', () => {
      expect(
        systemMessageFor(
          '<system-reminder>a'.repeat(ATTACK_LENGTH / 10),
          'system_reminder',
        ),
      ).toBe('System reminder: system-reminder');
    });
  });
});
