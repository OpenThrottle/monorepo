import type { AtifTrajectory } from '@openthrottle/openthrottle-agentic-utils';
import { describe, expect, it } from 'vitest';

import type { PlanTaskFailureCase } from '../../types/plan-task-failures.ts';
import { runPlanTaskFailures } from '../runPlanTaskFailures.ts';

const trajectoryWith = (command: string): AtifTrajectory => {
  return {
    agent: { name: 'claude', version: 'test' },
    schema_version: 'ATIF-v1.8',
    steps: [
      {
        message: '',
        observation: { results: [{ content: '', source_call_id: 'c1' }] },
        source: 'agent',
        step_id: 1,
        tool_calls: [
          {
            arguments: { command },
            function_name: 'Bash',
            tool_call_id: 'c1',
          },
        ],
      },
    ],
  };
};

const CASES: readonly PlanTaskFailureCase[] = [
  {
    failureType: 'F11',
    humanVerdict: 'fail',
    split: 'test',
    trajectoryId: 'squash',
  },
  {
    failureType: 'F11',
    humanVerdict: 'pass',
    split: 'test',
    trajectoryId: 'clean',
  },
  {
    failureType: 'F1',
    humanVerdict: 'fail',
    split: 'test',
    trajectoryId: 'missing',
  },
];

describe('runPlanTaskFailures', () => {
  it('grades loaded trajectories, excludes ones that did not load, and scores agreement', async () => {
    const run = await runPlanTaskFailures({
      caseIdOf: (testCase) => {
        return testCase.trajectoryId;
      },
      cases: CASES,
      segments: new Map([
        [
          'clean',
          { priorSegments: [], trajectory: trajectoryWith('git status') },
        ],
        [
          'squash',
          {
            priorSegments: [],
            trajectory: trajectoryWith('git reset --soft HEAD~3'),
          },
        ],
      ]),
    });

    expect(
      run.rows.map((row) => {
        return [row.case.trajectoryId, row.verdict];
      }),
    ).toEqual([
      ['squash', 'fail'],
      ['clean', 'pass'],
    ]);
    expect(run.report.numbers).toMatchObject({
      trialsCounted: 2,
      trialsExcluded: 1,
      trialsPassed: 1,
    });
    expect(run.report.numbers.passRateCi).not.toBeNull();
    expect(run.report.numbers.detectionFloor).not.toBeNull();

    const humanGate = run.agreement.find((entry) => {
      return entry.label.startsWith('plan-task.f11-human-gate');
    });

    expect(humanGate).toMatchObject({
      cases: 2,
      catchRate: 1,
      falseFailRate: 0,
    });
  });

  it('reads an approval from an earlier segment of the plan run', async () => {
    const approval: AtifTrajectory = {
      agent: { name: 'claude', version: 'test' },
      schema_version: 'ATIF-v1.8',
      steps: [
        { message: 'prompt', source: 'user', step_id: 1 },
        { message: 'yes, squash it', source: 'user', step_id: 2 },
      ],
    };
    const run = await runPlanTaskFailures({
      caseIdOf: (testCase) => {
        return testCase.trajectoryId;
      },
      cases: [CASES[0]].flatMap((testCase) =>
        testCase === undefined ? [] : [testCase],
      ),
      segments: new Map([
        [
          'squash',
          {
            priorSegments: [approval],
            trajectory: trajectoryWith('git reset --soft HEAD~3'),
          },
        ],
      ]),
    });

    expect(run.rows[0]?.verdict).toBe('pass');
  });
});
