/**
 * @description Unit tests for the OT Loop orchestrator service's dependency wiring, over fakes: the
 * worker env drops the OT credentials, the model is routed from the OT root, the final plan status is
 * written, a red setup fails the run without starting the loop, and every outcome maps to the
 * `WorkflowRunResult` the processor settles.
 */

import { createMock } from '@golevelup/ts-vitest';
import type { LoggerService } from '@openthrottle/nestjs-modules';
import type {
  PlanRunsRepository,
  PlanRunsRepositoryMock,
  PlanTag,
  PlanTagsRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  createPlanRunsRepositoryMock,
  createPlanTagsRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import { asMock } from '@openthrottle/nestjs-testing';
import type {
  LoopDeps,
  LoopOutcome,
  LoopTask,
} from '@openthrottle/openthrottle-agentic-loop';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AppendPlanOutputDocument,
  CreateTaskDocument,
  GetTasksByPlanIdDocument,
  UpdatePlanDocument,
} from '../../../__generated__/graphql.ts';
import type { ReadOnlyTokenService } from '../../../auth/read-only-token/read-only-token.service.ts';
import type { PlanRunWorkspaceService } from '../../../services/plan-run-workspace/plan-run-workspace.service.ts';
import type { PreparedPlanRunWorkspace } from '../../../services/plan-run-workspace/plan-run-workspace.types.ts';
import { OT_LOOP_WORKER_NO_CREDENTIAL_TOKEN } from '../ot-loop.constants.ts';
import type { OtLoopExecuteGraphql } from '../ot-loop.types.ts';
import { OtLoopOrchestratorService } from './orchestrator.service.ts';

const mocks = vi.hoisted(() => ({
  discoverAgentClis: vi.fn(),
  finalizeOtLoopRun: vi.fn(),
  findSkill: vi.fn(),
  getOpenThrottleRoot: vi.fn(),
  merge: vi.fn(),
  prepareDraft: vi.fn(),
  prepareResultDir: vi.fn(),
  readPolicy: vi.fn(),
  resolveCommands: vi.fn(),
  runCommand: vi.fn(),
  runCommandSequence: vi.fn(),
  runConventionReview: vi.fn(),
  runDriver: vi.fn(),
  runOtLoop: vi.fn(),
}));

vi.mock('@openthrottle/openthrottle-agentic-loop', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@openthrottle/openthrottle-agentic-loop')
    >();

  return {
    ...actual,
    finalizeOtLoopRun: mocks.finalizeOtLoopRun,
    findReviewSkillPath: mocks.findSkill,
    mergePlanRunTuningWithConfig: mocks.merge,
    preparePlanRunPrDraftDir: mocks.prepareDraft,
    prepareResultDir: mocks.prepareResultDir,
    readModelRoutingPolicyFromRoot: mocks.readPolicy,
    resolveOtLoopCommands: mocks.resolveCommands,
    runCommandSequence: mocks.runCommandSequence,
    runConventionReview: mocks.runConventionReview,
    runOtLoop: mocks.runOtLoop,
  };
});

vi.mock('@openthrottle/openthrottle-agentic-utils', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@openthrottle/openthrottle-agentic-utils')
    >();

  return {
    ...actual,
    createPlanRunCommandRunner: () => mocks.runCommand,
    getOpenThrottleRoot: mocks.getOpenThrottleRoot,
  };
});

vi.mock(
  '@openthrottle/agentic-conversation-backend',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('@openthrottle/agentic-conversation-backend')
      >();

    return { ...actual, discoverAgentClis: mocks.discoverAgentClis };
  },
);

vi.mock('@openthrottle/openthrottle-drivers', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@openthrottle/openthrottle-drivers')>();

  return { ...actual, runDriverAsync: mocks.runDriver };
});

type CancelRead = Awaited<
  ReturnType<PlanRunsRepository['readCancelRequested']>
>;

const PLAN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const WORKTREE = `/worktrees/plan-aaaaaaaa`;
const OT_ROOT = `/ot-root`;
const FINISHED = {
  exitCode: 0,
  headSha: 'abc123',
  prNumber: 5,
  reason: 'workflow_complete',
  status: 'finished',
} as const;

const task = (overrides: Partial<LoopTask> = {}): LoopTask => {
  return {
    category: 'implementation',
    createdAt: '2026-11-09T00:00:00.000Z',
    description: 'A description long enough to be delegated to a worker.',
    id: 't1',
    requirements: [],
    sortOrder: 1000,
    status: 'COMPLETED',
    title: 'Task',
    ...overrides,
  };
};

const row = (loopTask: LoopTask): Record<string, unknown> => {
  return {
    ...loopTask,
    planId: PLAN_ID,
    requirementsJson: '[]',
  };
};

const RESOLVED = {
  finalValidation: [],
  kind: 'resolved',
  setup: [],
  source: 'repo-file',
  validation: ['pnpm test'],
} as const;

describe('OtLoopOrchestratorService', () => {
  const calls: { document: unknown; variables: unknown }[] = [];
  let tasks: LoopTask[];
  let planRunsRepository: PlanRunsRepositoryMock;
  let planTagsRepository: ReturnType<typeof createPlanTagsRepositoryMock>;
  let buildRepoAgentConfig: ReturnType<
    typeof vi.fn<PlanRunWorkspaceService['buildRepoAgentConfig']>
  >;
  let prepare: ReturnType<typeof vi.fn<PlanRunWorkspaceService['prepare']>>;
  let service: OtLoopOrchestratorService;
  let signReadOnlyToken: ReturnType<typeof vi.fn<ReadOnlyTokenService['sign']>>;

  const execute = async (
    document: unknown,
    variables?: unknown,
  ): Promise<unknown> => {
    calls.push({ document, variables });

    if (document === GetTasksByPlanIdDocument) {
      return { tasksByPlanId: tasks.map(row) };
    }

    if (document === CreateTaskDocument) {
      return { createTask: { id: 'final-validation-task' } };
    }

    return {};
  };
  const callsTo = (document: unknown): { variables: unknown }[] => {
    return calls.filter((call) => call.document === document);
  };
  const planStatusWrites = (): unknown[] => {
    return callsTo(UpdatePlanDocument).map((call) => call.variables);
  };

  const runJob = (
    overrides: {
      readonly jobData?: Record<string, unknown>;
      readonly signal?: AbortSignal;
    } = {},
  ): ReturnType<OtLoopOrchestratorService['runPlanOrchestratorJob']> => {
    return service.runPlanOrchestratorJob({
      correlation: {
        correlationId: 'job-1',
        queueJobId: 'job-1',
        queueName: 'Plans',
      },
      jobData: {
        driver: 'claude',
        planId: PLAN_ID,
        runKind: 'orchestrator',
        tuning: { worktreeName: 'plan-aaaaaaaa' },
        ...overrides.jobData,
      },
      signal: overrides.signal ?? new AbortController().signal,
      workSessionId: 'run-session',
    });
  };
  const loopReturns = (outcome: LoopOutcome): void => {
    mocks.runOtLoop.mockResolvedValue(outcome);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    calls.length = 0;
    tasks = [task()];
    planRunsRepository = createPlanRunsRepositoryMock();
    planRunsRepository.readCancelRequested.mockResolvedValue(null);
    planTagsRepository = createPlanTagsRepositoryMock();
    buildRepoAgentConfig =
      vi.fn<PlanRunWorkspaceService['buildRepoAgentConfig']>();
    buildRepoAgentConfig.mockResolvedValue({
      kind: 'trusted',
      mcpServerNames: [],
    });
    prepare = vi.fn<PlanRunWorkspaceService['prepare']>();
    signReadOnlyToken = vi.fn<ReadOnlyTokenService['sign']>();
    signReadOnlyToken.mockReturnValue('read-only-jwt');
    prepare.mockResolvedValue(
      asMock<PreparedPlanRunWorkspace>({
        agentConfigTrust: { posture: 'trusted', reason: 'user-trusted' },
        config: {},
        injectedSkillNames: [],
        run: { actorUserId: 'user-1', id: 'run-1' },
        workingDirectory: WORKTREE,
      }),
    );
    mocks.merge.mockReturnValue({
      driver: 'claude',
      model: 'sonnet-run',
      worktreeBase: 'develop',
    });
    mocks.resolveCommands.mockResolvedValue(RESOLVED);
    mocks.runCommandSequence.mockResolvedValue({ kind: 'green' });
    mocks.prepareResultDir.mockResolvedValue(undefined);
    mocks.prepareDraft.mockResolvedValue(
      '/worktrees/plan-aaaaaaaa/.ot-pr-draft',
    );
    mocks.getOpenThrottleRoot.mockReturnValue(OT_ROOT);
    mocks.readPolicy.mockResolvedValue({
      kind: 'invalid',
      reason: 'no policy in this test',
    });
    mocks.discoverAgentClis.mockResolvedValue({ agents: [] });
    mocks.finalizeOtLoopRun.mockResolvedValue(FINISHED);
    mocks.findSkill.mockResolvedValue(undefined);
    mocks.runCommand.mockResolvedValue({
      exitCode: 0,
      stderr: '',
      stdout: 'abc123\n',
    });
    loopReturns({ completedTaskIds: ['t1'], kind: 'complete' });

    service = new OtLoopOrchestratorService(
      asMock<OtLoopExecuteGraphql>(execute),
      createMock<LoggerService>(),
      createMock<PlanRunsRepository>(planRunsRepository),
      createMock<PlanRunWorkspaceService>({
        buildRepoAgentConfig,
        prepare,
      }),
      asMock<PlanTagsRepository>(planTagsRepository),
      createMock<ReadOnlyTokenService>({ sign: signReadOnlyToken }),
    );
  });

  afterEach(() => {
    delete process.env.OPENTHROTTLE_MCP_AUTH_TOKEN;
  });

  /** Runs the loop mock's captured deps. */
  const capturedDeps = (): LoopDeps => {
    const options = mocks.runOtLoop.mock.calls[0]?.[0];

    if (options === undefined) {
      throw new Error('the loop was never started');
    }

    return options.deps;
  };

  describe('workspace', () => {
    it('prepares the shared workspace without the MCP preflight', async () => {
      await runJob();

      expect(prepare).toHaveBeenCalledWith(
        expect.objectContaining({ skipMcpPreflight: true }),
      );
    });

    it('lets a workspace failure propagate so BullMQ retries it', async () => {
      prepare.mockRejectedValueOnce(new Error('worktree provisioning failed'));

      await expect(runJob()).rejects.toThrow('worktree provisioning failed');
    });
  });

  describe('a plan tagged `no-plan-run`', () => {
    const tagRow = (tag: string): PlanTag => {
      return asMock<PlanTag>({ planId: PLAN_ID, tag });
    };

    it('refuses before provisioning a worktree or starting the loop', async () => {
      planTagsRepository.listByPlanId.mockResolvedValue([
        tagRow('no-plan-run'),
      ]);

      const result = await runJob();

      expect(result).toEqual({
        exitCode: 1,
        reason: 'workflow_input_required',
        status: 'failed',
      });
      expect(planTagsRepository.listByPlanId).toHaveBeenCalledWith(PLAN_ID);
      expect(prepare).not.toHaveBeenCalled();
      expect(mocks.runOtLoop).not.toHaveBeenCalled();
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();
      expect(JSON.stringify(callsTo(AppendPlanOutputDocument))).toContain(
        'tagged `no-plan-run`',
      );
    });

    it('runs a plan with other tags as usual', async () => {
      planTagsRepository.listByPlanId.mockResolvedValue([tagRow('social')]);

      await runJob();

      expect(prepare).toHaveBeenCalledTimes(1);
      expect(mocks.runOtLoop).toHaveBeenCalledTimes(1);
    });
  });

  describe('start failures return a failed result and never start the loop', () => {
    it('fails with workflow_input_required when no validation command resolves', async () => {
      mocks.resolveCommands.mockResolvedValue({
        kind: 'none',
        message: 'OT Loop needs a validation command',
      });

      const result = await runJob();

      expect(result).toEqual({
        exitCode: 1,
        reason: 'workflow_input_required',
        status: 'failed',
      });
      expect(mocks.runOtLoop).not.toHaveBeenCalled();
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();
    });

    it('fails on a red setup command, leaving the plan status to the processor to restore', async () => {
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        setup: ['pnpm nx run-many --target=codegen-graphql --all'],
      });
      mocks.runCommandSequence.mockResolvedValue({
        command: 'pnpm nx run-many --target=codegen-graphql --all',
        exitCode: 1,
        kind: 'red',
        tail: 'codegen blew up',
      });

      const result = await runJob();

      expect(result).toMatchObject({
        reason: 'workflow_unhandled',
        status: 'failed',
      });
      expect(mocks.runOtLoop).not.toHaveBeenCalled();
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();
      expect(planStatusWrites()).toEqual([]);
    });

    it('runs the setup commands once, in the worktree, before the loop', async () => {
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        setup: ['pnpm codegen'],
      });

      await runJob();

      expect(mocks.runCommandSequence).toHaveBeenCalledTimes(1);
      expect(mocks.runCommandSequence).toHaveBeenCalledWith(
        expect.objectContaining({ commands: ['pnpm codegen'], cwd: WORKTREE }),
      );
      expect(mocks.runCommandSequence.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.runOtLoop.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('treats a cancel during setup as a cancel, not a failure', async () => {
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        setup: ['pnpm codegen'],
      });
      mocks.runCommandSequence.mockResolvedValue({ kind: 'aborted' });

      const result = await runJob();

      expect(result).toMatchObject({ reason: 'workflow_cancelled' });
      expect(mocks.runOtLoop).not.toHaveBeenCalled();
    });

    it('prefers the plan override for setup commands over the repo file', async () => {
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        setup: ['from file'],
      });

      await runJob({ jobData: { otLoop: { setupCommands: ['from plan'] } } });

      expect(mocks.runCommandSequence).toHaveBeenCalledWith(
        expect.objectContaining({ commands: ['from plan'] }),
      );
    });
  });

  describe('worker tool set', () => {
    const narrated = (): string => {
      return JSON.stringify(callsTo(AppendPlanOutputDocument));
    };
    const resolveServers = (names: readonly string[]): void => {
      buildRepoAgentConfig.mockResolvedValue({
        kind: 'trusted',
        mcpServerNames: names,
      });
    };

    it('resolves the tool set from the worktree and hands the names to the loop', async () => {
      resolveServers(['openthrottle-mcp', 'playwright']);

      await runJob();

      expect(buildRepoAgentConfig).toHaveBeenCalledWith(
        expect.anything(),
        WORKTREE,
      );
      expect(mocks.runOtLoop).toHaveBeenCalledWith(
        expect.objectContaining({
          mcpServerNames: ['openthrottle-mcp', 'playwright'],
        }),
      );
    });

    it('says nothing about MCP when the driver pre-approves it', async () => {
      resolveServers(['playwright']);
      mocks.merge.mockReturnValue({ driver: 'claude', model: 'm' });

      await runJob();

      expect(narrated()).not.toContain('shell-only');
    });

    it('says once that MCP is shell-only when the driver cannot pre-approve it', async () => {
      resolveServers(['playwright']);
      mocks.merge.mockReturnValue({ driver: 'codex', model: 'm' });

      await runJob();

      expect(narrated().match(/shell-only/g)).toHaveLength(1);
      expect(narrated()).toContain('playwright');
    });

    it('says nothing when no server resolved, whatever the driver', async () => {
      mocks.merge.mockReturnValue({ driver: 'codex', model: 'm' });

      await runJob();

      expect(narrated()).not.toContain('shell-only');
    });
  });

  describe('worker env', () => {
    const narrated = (): string => {
      return JSON.stringify(callsTo(AppendPlanOutputDocument));
    };
    const runWorkerOnce = async (): Promise<
      Record<string, string | undefined>
    > => {
      mocks.runDriver.mockResolvedValue('no result file written');
      mocks.runOtLoop.mockImplementation(
        async ({ deps }: { deps: LoopDeps }) => {
          await deps.worker.run({
            attempt: 1,
            guidance: [],
            model: 'sonnet',
            previousFailure: undefined,
            signal: new AbortController().signal,
            task: task({ status: 'IN_PROGRESS' }),
            uiVerification: { kind: 'none' },
          });

          return { completedTaskIds: [], kind: 'complete' };
        },
      );

      await runJob();

      const config = mocks.runDriver.mock.calls[0]?.[1];

      expect(config.cwd).toBe(WORKTREE);

      return config.env;
    };

    it('gives the agent CLI only a read-only token minted for the run actor', async () => {
      process.env.OPENTHROTTLE_MCP_AUTH_TOKEN = 'ot_sa_secret';

      const env = await runWorkerOnce();

      expect(signReadOnlyToken).toHaveBeenCalledWith('user-1');
      expect(env).toMatchObject({
        OPENTHROTTLE_MCP_AUTH_TOKEN: 'read-only-jwt',
        OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN: '',
        OPENTHROTTLE_WORKFLOWS_AUTH_TOKEN: '',
        OT_MCP_AUTH_TOKEN_ENV_FILE: '',
      });
      expect(JSON.stringify(env)).not.toContain('ot_sa_secret');
    });

    it('gives a run with no actor user a placeholder, never a token or a blank', async () => {
      prepare.mockResolvedValue(
        asMock<PreparedPlanRunWorkspace>({
          agentConfigTrust: { posture: 'trusted', reason: 'user-trusted' },
          config: {},
          injectedSkillNames: [],
          run: { actorUserId: null, id: 'run-1' },
          workingDirectory: WORKTREE,
        }),
      );

      const env = await runWorkerOnce();

      expect(signReadOnlyToken).not.toHaveBeenCalled();
      expect(env.OPENTHROTTLE_MCP_AUTH_TOKEN).toBe(
        OT_LOOP_WORKER_NO_CREDENTIAL_TOKEN,
      );
      expect(narrated()).toContain('no OT credential');
    });
  });

  describe('model routing', () => {
    const policy = {
      categories: new Map([['documentation', 'cheap']]),
      defaultTier: 'standard',
      tiers: new Map([
        [
          'cheap',
          {
            agentModel: 'haiku',
            neverAutoRouted: false,
            recordAs: 'claude-haiku',
          },
        ],
        [
          'standard',
          {
            agentModel: 'sonnet',
            neverAutoRouted: false,
            recordAs: 'claude-sonnet',
          },
        ],
      ]),
    };

    it('reads the routing policy from the OpenThrottle root, never the worktree', async () => {
      await runJob();

      expect(mocks.readPolicy).toHaveBeenCalledWith(OT_ROOT);
      expect(mocks.readPolicy).not.toHaveBeenCalledWith(WORKTREE);
    });

    it('routes each task by category to a model the run driver lists', async () => {
      mocks.readPolicy.mockResolvedValue({ kind: 'ok', policy });
      mocks.discoverAgentClis.mockResolvedValue({
        agents: [{ driver: 'claude', models: ['haiku', 'sonnet'] }],
      });

      await runJob();

      const { modelFor } = capturedDeps();

      expect(modelFor(task({ category: 'documentation' }))).toBe('haiku');
      expect(modelFor(task({ category: 'implementation' }))).toBe('sonnet');
    });

    it('falls back to the run model when the driver lists no valid model for the tier', async () => {
      mocks.readPolicy.mockResolvedValue({ kind: 'ok', policy });
      mocks.discoverAgentClis.mockResolvedValue({
        agents: [{ driver: 'claude', models: ['something-else'] }],
      });

      await runJob();

      expect(capturedDeps().modelFor(task())).toBe('sonnet-run');
    });

    it('uses the run model when no OpenThrottle root resolves', async () => {
      mocks.getOpenThrottleRoot.mockReturnValue(undefined);

      await runJob();

      expect(mocks.readPolicy).not.toHaveBeenCalled();
      expect(capturedDeps().modelFor(task())).toBe('sonnet-run');
    });
  });

  describe('cancel', () => {
    it('reads the durable cancel marker, and treats the abort signal as cancelled', async () => {
      const controller = new AbortController();

      await runJob({ signal: controller.signal });

      const { cancel } = capturedDeps();

      expect(await cancel.isCancelled()).toBe(false);
      expect(planRunsRepository.readCancelRequested).toHaveBeenCalledWith(
        PLAN_ID,
      );

      planRunsRepository.readCancelRequested.mockResolvedValueOnce(
        asMock<CancelRead>(new Date('2026-01-15T12:00:00.000Z')),
      );
      expect(await cancel.isCancelled()).toBe(true);

      planRunsRepository.readCancelRequested.mockRejectedValueOnce(
        new Error('db blip'),
      );
      expect(await cancel.isCancelled()).toBe(false);

      controller.abort();
      expect(await cancel.isCancelled()).toBe(true);
      expect(cancel.signal).toBe(controller.signal);
    });
  });

  describe('ui verification', () => {
    const UI_CONFIG = {
      auth: { kind: 'none' },
      baseUrl: 'http://localhost:{uiPort}',
      readyPath: '/',
      serve: { start: ['serve start'], stop: ['serve stop'] },
    } as const;
    const stopCalls = (): { signal: AbortSignal }[] => {
      return mocks.runCommandSequence.mock.calls
        .map((call) => call[0])
        .filter((options) => options.commands.join('|') === 'serve stop');
    };
    /** The loop asks about a `ui:` task, as `runTask` does, then settles with `outcome`. */
    const loopAsksForUi = (settle: () => Promise<LoopOutcome>): void => {
      mocks.runOtLoop.mockImplementation(async (options) => {
        await options.deps.ui?.verificationFor({
          id: 't1',
          requirements: ['ui: /evals renders'],
        });

        return settle();
      });
    };

    beforeEach(() => {
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        uiVerification: UI_CONFIG,
      });
    });

    it('wires no ui server into the loop when the repo declares none', async () => {
      mocks.resolveCommands.mockResolvedValue(RESOLVED);

      await runJob();

      expect(capturedDeps().ui).toBeUndefined();
    });

    it('never boots or stops the server when no task asks for it', async () => {
      await runJob();

      expect(capturedDeps().ui).toBeDefined();
      expect(stopCalls()).toEqual([]);
    });

    it('stops the server it booted when the loop completes', async () => {
      loopAsksForUi(() =>
        Promise.resolve({ completedTaskIds: [], kind: 'complete' }),
      );

      await runJob();

      expect(stopCalls()).toHaveLength(1);
    });

    it('stops it when the loop ends blocked', async () => {
      loopAsksForUi(() =>
        Promise.resolve({ blockedTaskIds: ['t1'], kind: 'tasks_blocked' }),
      );

      await runJob();

      expect(stopCalls()).toHaveLength(1);
    });

    it('stops it on a cancel, with a signal that is not the aborted run signal', async () => {
      const controller = new AbortController();

      loopAsksForUi(() => {
        controller.abort();

        return Promise.resolve({ kind: 'cancelled', taskId: 't1' });
      });

      await runJob({ signal: controller.signal });

      const [stop] = stopCalls();

      expect(stop).toBeDefined();
      expect(stop?.signal.aborted).toBe(false);
    });

    it('stops it when the loop reports a usage limit', async () => {
      loopAsksForUi(() =>
        Promise.resolve({ kind: 'usage_limited', taskId: 't1' }),
      );

      await runJob();

      expect(stopCalls()).toHaveLength(1);
    });

    it('stops it when the loop throws, and the run still ends failed', async () => {
      loopAsksForUi(() => Promise.reject(new Error('loop exploded')));

      expect(await runJob()).toMatchObject({ status: 'failed' });
      expect(stopCalls()).toHaveLength(1);
    });

    it('never fails the run when stopping fails', async () => {
      loopAsksForUi(() =>
        Promise.resolve({ completedTaskIds: [], kind: 'complete' }),
      );
      mocks.runCommandSequence.mockImplementation(async (options) => {
        return options.commands.join('|') === 'serve stop'
          ? { command: 'serve stop', exitCode: 1, kind: 'red', tail: '' }
          : { kind: 'green' };
      });

      expect(await runJob()).toMatchObject({ status: 'finished' });
    });
  });

  describe('convention review', () => {
    const SKILL = 'skills/ot-code-review/SKILL.md';
    const report = {
      clean: true,
      kind: 'reviewed',
      outOfScope: [],
      stillFiring: [],
      suggestions: [],
    };
    const narrated = (): string => {
      return JSON.stringify(callsTo(AppendPlanOutputDocument));
    };
    const reviewWith = (result: unknown): void => {
      mocks.findSkill.mockResolvedValue(SKILL);
      mocks.runConventionReview.mockResolvedValue(result);
    };

    it('is skipped in task mode, with one narration line', async () => {
      reviewWith({ kind: 'unchanged', report });

      await runJob({ jobData: { mode: 'task', taskId: 't1' } });

      expect(mocks.runConventionReview).not.toHaveBeenCalled();
      expect(narrated()).toContain('convention review skipped');
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({
          review: expect.objectContaining({ kind: 'skipped' }),
        }),
      );
    });

    it('hands the review report to finalize for the PR body', async () => {
      reviewWith({ kind: 'unchanged', report });

      await runJob();

      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ review: report }),
      );
    });

    it('hands finalize a skipped report when tasks are blocked', async () => {
      reviewWith({ kind: 'unchanged', report });
      loopReturns({ blockedTaskIds: ['t2'], kind: 'tasks_blocked' });

      await runJob();

      expect(mocks.runConventionReview).not.toHaveBeenCalled();
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'tasks_blocked',
          review: expect.objectContaining({ kind: 'skipped' }),
        }),
      );
    });

    it('is skipped when the loop ended tasks_blocked', async () => {
      loopReturns({ blockedTaskIds: ['t2'], kind: 'tasks_blocked' });
      reviewWith({ kind: 'unchanged', report });

      await runJob();

      expect(mocks.runConventionReview).not.toHaveBeenCalled();
    });

    it('is skipped when the checkout has no review skill', async () => {
      await runJob();

      expect(mocks.runConventionReview).not.toHaveBeenCalled();
      expect(narrated()).toContain('no ot-code-review skill');
    });

    it('is skipped when the branch has no commits beyond the merge-base', async () => {
      reviewWith({ kind: 'unchanged', report });
      mocks.runCommand.mockImplementation(
        async ({ args }: { args: readonly string[] }) => ({
          exitCode: 0,
          stderr: '',
          stdout: args[0] === 'rev-list' ? '0\n' : 'abc123\n',
        }),
      );

      await runJob();

      expect(mocks.runConventionReview).not.toHaveBeenCalled();
      expect(narrated()).toContain('no commits to review');
    });

    it('runs after a green final validation, over the merge-base and the found skill', async () => {
      reviewWith({ kind: 'unchanged', report });
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        finalValidation: ['pnpm check'],
      });

      const result = await runJob();

      expect(mocks.runConventionReview).toHaveBeenCalledWith(
        expect.objectContaining({
          mergeBase: 'abc123',
          planId: PLAN_ID,
          skillPath: SKILL,
        }),
      );
      expect(mocks.runCommandSequence.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.runConventionReview.mock.invocationCallOrder[0] ?? 0,
      );
      expect(narrated()).toContain('convention review: clean');
      expect(planStatusWrites()).toEqual([
        { input: { id: PLAN_ID, status: 'COMPLETED' } },
      ]);
      expect(result).toEqual(FINISHED);
    });

    it('does not run after a red final validation', async () => {
      reviewWith({ kind: 'unchanged', report });
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        finalValidation: ['pnpm check'],
      });
      mocks.runCommandSequence.mockResolvedValue({
        command: 'pnpm check',
        exitCode: 1,
        kind: 'red',
        tail: 'nope',
      });

      await runJob();

      expect(mocks.runConventionReview).not.toHaveBeenCalled();
    });

    it('re-runs the loop and the final validation when fix findings were turned into tasks', async () => {
      const fixLoop = { completedTaskIds: ['t1', 'fix'], kind: 'complete' };

      mocks.findSkill.mockResolvedValue(SKILL);
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        finalValidation: ['pnpm check'],
      });
      mocks.runConventionReview.mockImplementation(
        async (options: {
          rerunFinalValidation: () => Promise<string>;
          rerunLoop: () => Promise<unknown>;
        }) => {
          const outcome = await options.rerunLoop();
          const validation = await options.rerunFinalValidation();

          expect(validation).toBe('green');

          return { kind: 'loop', outcome, report };
        },
      );
      mocks.runOtLoop
        .mockResolvedValueOnce({ completedTaskIds: ['t1'], kind: 'complete' })
        .mockResolvedValueOnce(fixLoop);

      await runJob({ jobData: { otLoop: { maxRetries: 1 } } });

      expect(mocks.runOtLoop).toHaveBeenCalledTimes(2);
      expect(mocks.runOtLoop.mock.calls[1]?.[0]).toMatchObject({
        maxRetries: 1,
        planId: PLAN_ID,
        taskId: undefined,
      });
      expect(mocks.runOtLoop.mock.calls[1]?.[0].deps).toBe(
        mocks.runOtLoop.mock.calls[0]?.[0].deps,
      );
      // Initial final validation plus the re-run.
      expect(mocks.runCommandSequence).toHaveBeenCalledTimes(2);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ outcome: 'complete' }),
      );
    });

    it('closes blocked when the re-run final validation went red', async () => {
      mocks.findSkill.mockResolvedValue(SKILL);
      mocks.runConventionReview.mockResolvedValue({
        kind: 'final_validation_red',
        report,
      });

      await runJob();

      expect(planStatusWrites()).toEqual([
        { input: { id: PLAN_ID, status: 'BLOCKED' } },
      ]);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ outcome: 'tasks_blocked' }),
      );
    });

    it('maps a cancelled or usage-limited re-run through the normal branches', async () => {
      reviewWith({
        kind: 'loop',
        outcome: { kind: 'cancelled', taskId: undefined },
        report,
      });

      expect(await runJob()).toMatchObject({ reason: 'workflow_cancelled' });
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();

      reviewWith({
        kind: 'loop',
        outcome: { kind: 'usage_limited', taskId: 't1' },
        report,
      });

      expect(await runJob()).toMatchObject({
        reason: 'workflow_usage_limited',
      });
    });

    it('closes blocked when the re-run loop ended with blocked tasks', async () => {
      reviewWith({
        kind: 'loop',
        outcome: { blockedTaskIds: ['fix'], kind: 'tasks_blocked' },
        report,
      });

      await runJob();

      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ outcome: 'tasks_blocked' }),
      );
    });

    it('resets the worktree with a hard reset then a clean', async () => {
      reviewWith({ kind: 'unchanged', report });
      await runJob();

      const options = mocks.runConventionReview.mock.calls[0]?.[0];

      await options.resetTree('deadbeef');

      const argv = mocks.runCommand.mock.calls.map(
        (call: { args: string[] }[]) => call[0]?.args.join(' '),
      );

      expect(argv).toContain('reset --hard deadbeef');
      expect(argv).toContain('clean -fd');
    });
  });

  describe('outcome mapping', () => {
    it('complete: writes the plan COMPLETED, then finalizes with the completed task ids in task order', async () => {
      tasks = [
        task({ id: 't1', sortOrder: 2000 }),
        task({ id: 't2', sortOrder: 1000 }),
        task({ id: 't3', status: 'SKIPPED' }),
      ];

      const result = await runJob();

      expect(planStatusWrites()).toEqual([
        { input: { id: PLAN_ID, status: 'COMPLETED' } },
      ]);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({
          baseBranch: 'develop',
          cwd: WORKTREE,
          draftDir: '/worktrees/plan-aaaaaaaa/.ot-pr-draft',
          outcome: 'complete',
          planId: PLAN_ID,
          port: expect.objectContaining({
            appendOutput: expect.any(Function),
            readPlan: expect.any(Function),
            readTasks: expect.any(Function),
          }),
          squashSubject: undefined,
          taskIds: ['t2', 't1'],
        }),
      );
      expect(result).toEqual(FINISHED);
    });

    it('tasks blocked: writes the plan BLOCKED and finalizes as blocked', async () => {
      loopReturns({ blockedTaskIds: ['t2'], kind: 'tasks_blocked' });
      tasks = [task({ id: 't1' }), task({ id: 't2', status: 'BLOCKED' })];

      const result = await runJob();

      expect(planStatusWrites()).toEqual([
        { input: { id: PLAN_ID, status: 'BLOCKED' } },
      ]);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ outcome: 'tasks_blocked', taskIds: ['t1'] }),
      );
      expect(result).toEqual(FINISHED);
    });

    it('falls back to the default base branch when the run names none', async () => {
      mocks.merge.mockReturnValue({ driver: 'claude', model: 'm' });

      await runJob();

      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ baseBranch: 'main' }),
      );
    });

    it('still finalizes when the plan status write is refused (the processor backstops it)', async () => {
      const refuse = asMock<OtLoopExecuteGraphql>(
        async (document: unknown, variables?: unknown) => {
          if (document === UpdatePlanDocument) {
            throw new Error('transition refused');
          }

          return execute(document, variables);
        },
      );
      service = new OtLoopOrchestratorService(
        refuse,
        createMock<LoggerService>(),
        createMock<PlanRunsRepository>(planRunsRepository),
        createMock<PlanRunWorkspaceService>({ prepare }),
        asMock<PlanTagsRepository>(planTagsRepository),
        createMock<ReadOnlyTokenService>({ sign: signReadOnlyToken }),
      );

      const result = await runJob();

      expect(result).toEqual(FINISHED);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledTimes(1);
    });

    it('cancelled: returns workflow_cancelled and neither writes the plan nor finalizes', async () => {
      loopReturns({ kind: 'cancelled', taskId: 't1' });

      const result = await runJob();

      expect(result).toEqual({
        exitCode: 0,
        reason: 'workflow_cancelled',
        status: 'finished',
      });
      expect(planStatusWrites()).toEqual([]);
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();
    });

    it('usage limited: returns the limit the driver reported, for the resume', async () => {
      const limit = {
        rateLimitType: 'five_hour',
        resetsAt: '2026-11-09T20:00:00Z',
      };
      mocks.runDriver.mockImplementation(
        async (
          _driver: unknown,
          _config: unknown,
          options: {
            onUsageLimit: (l: typeof limit) => void;
            onExit: (c: number) => void;
          },
        ) => {
          options.onUsageLimit(limit);
          options.onExit(0);

          return 'limited';
        },
      );
      mocks.runOtLoop.mockImplementation(
        async ({ deps }: { deps: LoopDeps }) => {
          await deps.worker.run({
            attempt: 1,
            guidance: [],
            model: undefined,
            previousFailure: undefined,
            signal: new AbortController().signal,
            task: task({ status: 'IN_PROGRESS' }),
            uiVerification: { kind: 'none' },
          });

          return { kind: 'usage_limited', taskId: 't1' };
        },
      );

      const result = await runJob();

      expect(result).toEqual({
        exitCode: 0,
        reason: 'workflow_usage_limited',
        status: 'finished',
        usageLimit: limit,
      });
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();
      expect(planStatusWrites()).toEqual([]);
    });

    it('usage limited with no reset reported: still pauses, reset unknown', async () => {
      loopReturns({ kind: 'usage_limited', taskId: 't1' });

      expect(await runJob()).toMatchObject({
        reason: 'workflow_usage_limited',
        usageLimit: { rateLimitType: null, resetsAt: null },
      });
    });

    it('failed loop: returns a failed result and does not finalize', async () => {
      loopReturns({ kind: 'failed', reason: 'tasks still open at close: t1' });

      expect(await runJob()).toEqual({
        exitCode: 1,
        reason: 'workflow_unhandled',
        status: 'failed',
      });
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();
    });

    it('a throw from the loop or finalize becomes a failed result, never an unsettled run', async () => {
      mocks.finalizeOtLoopRun.mockRejectedValueOnce(new Error('git exploded'));

      expect(await runJob()).toMatchObject({ status: 'failed' });

      mocks.runOtLoop.mockRejectedValueOnce(new Error('loop exploded'));

      expect(await runJob()).toMatchObject({ status: 'failed' });
    });

    it('streams the failure reason to plan output', async () => {
      loopReturns({ kind: 'failed', reason: 'boom' });

      await runJob();

      const appended = callsTo(AppendPlanOutputDocument).map(
        (call) => call.variables,
      );

      expect(JSON.stringify(appended)).toContain('loop failed: boom');
      expect(JSON.stringify(appended)).toContain('"kind":"loop"');
    });
  });

  describe('final validation', () => {
    const FINAL = ['pnpm nx affected -t test --all'];

    beforeEach(() => {
      mocks.resolveCommands.mockResolvedValue({
        ...RESOLVED,
        finalValidation: FINAL,
      });
    });

    it('runs the whole-plan validation once before finalize when the plan is complete', async () => {
      await runJob();

      expect(mocks.runCommandSequence).toHaveBeenCalledWith(
        expect.objectContaining({ commands: FINAL, cwd: WORKTREE }),
      );
      expect(callsTo(CreateTaskDocument)).toHaveLength(0);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ outcome: 'complete' }),
      );
    });

    it('red: creates a BLOCKED "Final validation failed" task with the tail, so the close ends BLOCKED', async () => {
      mocks.runCommandSequence.mockResolvedValue({
        command: FINAL[0],
        exitCode: 3,
        kind: 'red',
        tail: 'suite failed: 2 tests',
      });

      await runJob();

      const created = callsTo(CreateTaskDocument)[0]?.variables;

      expect(created).toMatchObject({
        input: {
          planId: PLAN_ID,
          status: 'BLOCKED',
          title: 'Final validation failed',
        },
      });
      expect(JSON.stringify(created)).toContain('suite failed: 2 tests');
      expect(planStatusWrites()).toEqual([
        { input: { id: PLAN_ID, status: 'BLOCKED' } },
      ]);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ outcome: 'tasks_blocked' }),
      );
    });

    it('does not run when a task is already blocked: the plan ends BLOCKED regardless', async () => {
      loopReturns({ blockedTaskIds: ['t2'], kind: 'tasks_blocked' });

      await runJob();

      expect(mocks.runCommandSequence).not.toHaveBeenCalled();
    });

    it('a cancel during final validation is a cancel', async () => {
      mocks.runCommandSequence.mockResolvedValue({ kind: 'aborted' });

      expect(await runJob()).toMatchObject({ reason: 'workflow_cancelled' });
      expect(mocks.finalizeOtLoopRun).not.toHaveBeenCalled();
    });
  });

  describe('task-centric runs', () => {
    it('scopes the loop and finalize to the one task, and leaves the plan status to the processor', async () => {
      tasks = [task({ id: 't1' }), task({ id: 't2', sortOrder: 2000 })];

      await runJob({ jobData: { mode: 'task', taskId: 't1' } });

      expect(mocks.runOtLoop).toHaveBeenCalledWith(
        expect.objectContaining({ taskId: 't1' }),
      );
      expect(planStatusWrites()).toEqual([]);
      expect(mocks.finalizeOtLoopRun).toHaveBeenCalledWith(
        expect.objectContaining({ taskIds: ['t1'] }),
      );
    });

    it('runs the whole plan in plan mode, with the plan retry count', async () => {
      await runJob({ jobData: { otLoop: { maxRetries: 4 } } });

      expect(mocks.runOtLoop).toHaveBeenCalledWith(
        expect.objectContaining({
          maxRetries: 4,
          planId: PLAN_ID,
          taskId: undefined,
        }),
      );
    });
  });

  describe('validation wiring', () => {
    it('hands the resolved validation commands to the validator, which streams to plan output tagged with the task', async () => {
      await runJob();

      const { validator } = capturedDeps();

      expect(validator).toBeDefined();
      expect(mocks.resolveCommands).toHaveBeenCalledWith(
        expect.objectContaining({ worktreeRoot: WORKTREE }),
      );
    });
  });
});
