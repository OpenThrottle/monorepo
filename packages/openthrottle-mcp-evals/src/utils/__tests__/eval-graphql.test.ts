import type { AtifTrajectory } from '@openthrottle/openthrottle-agentic-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { GraphqlFn } from '../eval-graphql.ts';
import {
  createGraphql,
  loadCaseIds,
  loadSegments,
  recordReplayRun,
} from '../eval-graphql.ts';

const atif = (marker: string): AtifTrajectory => {
  return {
    agent: { name: 'claude', version: 'test' },
    schema_version: 'ATIF-v1.8',
    steps: [{ message: marker, source: 'agent', step_id: 1 }],
  };
};

const stored = (id: string, createdAt: string) => {
  return {
    createdAt,
    id,
    planRunId: 'run-1',
    trajectoryJson: JSON.stringify(atif(id)),
  };
};

describe('createGraphql', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts to /graphql with the bearer token and returns data', async () => {
    const fetchMock = vi.fn(() => {
      return Promise.resolve(
        new Response(JSON.stringify({ data: { ok: true } })),
      );
    });

    vi.stubGlobal('fetch', fetchMock);

    await expect(
      createGraphql('http://host/', 'tok')('query { ok }', {}),
    ).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://host/graphql',
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: 'Bearer tok' }),
      }),
    );
  });

  it('rejects on GraphQL errors', async () => {
    vi.stubGlobal('fetch', () => {
      return Promise.resolve(
        new Response(JSON.stringify({ errors: [{ message: 'nope' }] })),
      );
    });

    await expect(
      createGraphql('http://host', undefined)('query { ok }', {}),
    ).rejects.toThrow('nope');
  });
});

describe('loadSegments', () => {
  it('returns the trajectory and only the earlier segments of its plan run, oldest first', async () => {
    const graphql: GraphqlFn = (query) => {
      if (query.includes('agentTrajectoriesByPlanRun')) {
        return Promise.resolve({
          agentTrajectoriesByPlanRun: [
            stored('later', '2026-11-28T03:00:00Z'),
            stored('target', '2026-11-28T02:00:00Z'),
            stored('second', '2026-11-28T01:00:00Z'),
            stored('first', '2026-11-28T00:00:00Z'),
          ],
        });
      }

      return Promise.resolve({
        agentTrajectory: stored('target', '2026-11-28T02:00:00Z'),
      });
    };
    const loaded = await loadSegments(graphql, 'target');

    expect(loaded?.trajectory.steps[0]?.message).toBe('target');
    expect(
      loaded?.priorSegments.map((segment) => {
        return segment.steps[0]?.message;
      }),
    ).toEqual(['first', 'second']);
  });

  it('is undefined for a missing trajectory', async () => {
    await expect(
      loadSegments(() => Promise.resolve({ agentTrajectory: null }), 'x'),
    ).resolves.toBeUndefined();
  });
});

describe('loadCaseIds', () => {
  it('maps source trajectory ids to case ids, and is empty with no dataset', async () => {
    const graphql: GraphqlFn = () => {
      return Promise.resolve({
        evalDataset: {
          cases: [
            { id: 'case-1', sourceTrajectoryId: 't-1' },
            { id: 'case-2', sourceTrajectoryId: null },
          ],
        },
      });
    };

    await expect(loadCaseIds(graphql, 'ds')).resolves.toEqual(
      new Map([['t-1', 'case-1']]),
    );
    await expect(loadCaseIds(graphql, undefined)).resolves.toEqual(new Map());
  });
});

describe('recordReplayRun', () => {
  it('records the run, each trial with its trajectory, every grade, then completes the run', async () => {
    const calls: { readonly input: unknown; readonly operation: string }[] = [];
    const graphql: GraphqlFn = (query, variables) => {
      const operation = /mutation (\w+)/.exec(query)?.[1] ?? '?';

      calls.push({ input: variables.input, operation });

      return Promise.resolve({
        recordEvalRun: { id: 'run-1' },
        recordEvalTrial: { id: 'trial-1' },
      });
    };
    const runId = await recordReplayRun(graphql, {
      datasetId: 'ds',
      driver: 'replay',
      model: null,
      trials: [
        {
          caseId: 'case-1',
          grades: [
            {
              errorReason: null,
              evidence: 'q',
              graderId: 'g',
              graderKind: 'judge',
              graderVersion: '2',
              judgeDriver: 'codex',
              judgeModel: 'codex:default',
              verdict: 'fail',
            },
          ],
          trajectoryId: 't-1',
        },
      ],
    });

    expect(runId).toBe('run-1');
    expect(
      calls.map((call) => {
        return call.operation;
      }),
    ).toEqual(['replayRun', 'replayTrial', 'replayGrade', 'replayDone']);
    expect(calls[1]?.input).toMatchObject({
      caseId: 'case-1',
      runId: 'run-1',
      trajectoryId: 't-1',
    });
    expect(calls[2]?.input).toMatchObject({
      evidenceJson: JSON.stringify({ evidence: 'q' }),
      judgeModel: 'codex:default',
      trialId: 'trial-1',
    });
  });
});
