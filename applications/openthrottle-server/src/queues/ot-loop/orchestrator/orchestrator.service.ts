import { mkdir } from 'node:fs/promises';

import { Inject, Injectable } from '@nestjs/common';
import { discoverAgentClis } from '@openthrottle/agentic-conversation-backend';
import { LoggerService } from '@openthrottle/nestjs-modules';
import {
  PlanRunsRepository,
  PlanTagsRepository,
} from '@openthrottle/nestjs-repositories-server';
import { toErrorMessage } from '@openthrottle/nodejs-utils';
import type {
  CommandSequenceResult,
  ConventionReviewer,
  ConventionReviewReport,
  LoopClient,
  LoopDeps,
  LoopOutcome,
  LoopTask,
  ModelRoutingPolicy,
  UiServerController,
  UiVerificationConfig,
  UiVerificationRecord,
  WorkflowFailedReason,
  WorkflowRunResult,
} from '@openthrottle/openthrottle-agentic-loop';
import {
  createCommandValidator,
  createCommitlintLinter,
  createLoopGit,
  createModelRouter,
  createPlaywrightUiSignIn,
  createUiServerController,
  DEFAULT_COMMAND_TIMEOUT_MS,
  finalizeOtLoopRun,
  findReviewSkillPath,
  firstErrorLine,
  labelForCommand,
  LOOP_OUTPUT_KIND,
  LOOP_PLAN_STATUS,
  LOOP_TASK_STATUS,
  mergePlanRunTuningWithConfig,
  nodeResolverFs,
  preparePlanRunPrDraftDir,
  prepareResultDir,
  probeUrl,
  readModelRoutingPolicyFromRoot,
  resolveOtLoopCommands,
  resolveUiPort,
  runCommandSequence,
  runConventionReview,
  runOtLoop,
  spawnShellCommand,
  systemScheduleClock,
  systemUiClock,
  UI_READY_TIMEOUT_MS,
} from '@openthrottle/openthrottle-agentic-loop';
import type { PlanRunCommandRunner } from '@openthrottle/openthrottle-agentic-utils';
import type { AgentConfigTrust } from '@openthrottle/openthrottle-agentic-utils';
import {
  createPlanRunCommandRunner,
  getOpenThrottleRoot,
  resolveHookPluginDirs,
} from '@openthrottle/openthrottle-agentic-utils';
import type {
  DriverReasoningEffortsValue,
  DriverRepoAgentConfig,
  DriversValue,
  UsageLimit,
} from '@openthrottle/openthrottle-drivers';
import {
  DRIVER_REASONING_EFFORTS,
  getDriver,
  parseDriverId,
  runDriverAsync,
} from '@openthrottle/openthrottle-drivers';

import { CreateTaskDocument } from '../../../__generated__/graphql.ts';
import { ReadOnlyTokenService } from '../../../auth/read-only-token/read-only-token.service.ts';
import { findRunExcludingTag } from '../../../graphql/plans/plan-enqueue/run-excluded-tags/run-excluded-tags.utils.ts';
import { PlanRunWorkspaceService } from '../../../services/plan-run-workspace/plan-run-workspace.service.ts';
import {
  OT_LOOP_DEFAULT_BASE_BRANCH,
  OT_LOOP_EXECUTE_GRAPHQL,
  OT_LOOP_FINAL_VALIDATION_TASK_CATEGORY,
  OT_LOOP_FINAL_VALIDATION_TASK_TITLE,
  OT_LOOP_NARRATION_PREFIX,
} from '../ot-loop.constants.ts';
import type {
  OtLoopExecuteGraphql,
  PlanOutputWriter,
} from '../ot-loop.types.ts';
import {
  buildFinalValidationDescription,
  buildSessionOptions,
  buildWorkerEnv,
  formatNarration,
  toTimeoutMs,
} from '../ot-loop.utils.ts';
import { createOtLoopClient } from '../ot-loop-client.factory.ts';
import { createOtLoopFinalizePort } from '../ot-loop-finalize-port.factory.ts';
import { createOtLoopReviewRunner } from '../ot-loop-review-runner.factory.ts';
import { createOtLoopWorkerRunner } from '../ot-loop-worker-runner.factory.ts';
import { createPlanOutputWriter } from '../plan-output-writer.factory.ts';
import type { RunOtLoopJobParams } from './orchestrator.types.ts';
import {
  branchAddsMigration,
  resetWorktreeTo,
  resolveReviewMergeBase,
  summarizeConventionReview,
} from './orchestrator.utils.ts';

const DRIVER_REASONING_EFFORT_VALUES: readonly DriverReasoningEffortsValue[] =
  Object.values(DRIVER_REASONING_EFFORTS);

const toModel = (value: string | null | undefined): string | undefined => {
  return value === undefined || value === null || value.trim() === ''
    ? undefined
    : value.trim();
};

const toEffort = (
  value: string | null | undefined,
): DriverReasoningEffortsValue | undefined => {
  return DRIVER_REASONING_EFFORT_VALUES.find((level) => level === value);
};

const failed = (
  reason: Exclude<WorkflowFailedReason, 'workflow_agent_account_error'>,
): WorkflowRunResult => {
  return { exitCode: 1, reason, status: 'failed' };
};

const cancelled: WorkflowRunResult = {
  exitCode: 0,
  reason: 'workflow_cancelled',
  status: 'finished',
};

const compareByOrder = (a: LoopTask, b: LoopTask): number => {
  if (a.sortOrder !== b.sortOrder) {
    return a.sortOrder - b.sortOrder;
  }

  return a.createdAt.localeCompare(b.createdAt);
};

type ClosableOutcome = Extract<
  LoopOutcome,
  { kind: 'complete' | 'tasks_blocked' }
>;

const isClosable = (outcome: LoopOutcome): outcome is ClosableOutcome => {
  return outcome.kind === 'complete' || outcome.kind === 'tasks_blocked';
};

interface CloseInput {
  readonly baseBranch: string;
  readonly client: LoopClient;
  readonly cwd: string;
  readonly deps: LoopDeps;
  readonly finalValidation: readonly string[];
  readonly maxRetries: number | undefined;
  readonly mcpServerNames: readonly string[];
  readonly onlyTaskId: string | undefined;
  readonly outcome: LoopOutcome;
  readonly output: PlanOutputWriter;
  readonly planId: string;
  readonly reviewer: ConventionReviewer;
  readonly runCommand: PlanRunCommandRunner;
  readonly say: (message: string) => void;
  readonly signal: AbortSignal;
  readonly uiRecords: UiVerificationRecord[];
  readonly usage: UsageLimit | undefined;
  readonly workSessionId: string | null | undefined;
}

/** @description What the review step decided: close with this outcome and report, or end the run with this result. */
type ReviewStep =
  | {
      readonly closing: ClosableOutcome;
      readonly conventionReview: ConventionReviewReport;
      readonly kind: 'close';
    }
  | { readonly kind: 'return'; readonly result: WorkflowRunResult };

/**
 * @description The OT Loop runner (docs/workflows/ot-loop-job.md): the BullMQ job is the ot-loop
 * parent and the agent CLI is the step-2 worker. This service builds the loop package's
 * dependencies over the server's worker-scoped GraphQL executor, the shared
 * {@link PlanRunWorkspaceService} (worktree, checkout registration, foreign-skill injection, config;
 * no MCP preflight), `runDriverAsync` and the shell, runs the pure state machine, then closes: it writes the
 * final plan status itself, runs the whole-plan validation, and hands push and the draft PR to
 * `finalizeOtLoopRun`. It returns a `WorkflowRunResult`, so `PlansProcessor` settles
 * every exit through its existing branches. A failure at start (no commands, red setup) is a
 * `failed` result; the processor restores the plan's pre-run status.
 */
@Injectable()
export class OtLoopOrchestratorService {
  constructor(
    @Inject(OT_LOOP_EXECUTE_GRAPHQL)
    private readonly executeGraphqlV2: OtLoopExecuteGraphql,
    private readonly logger: LoggerService,
    private readonly planRunsRepository: PlanRunsRepository,
    private readonly planRunWorkspaceService: PlanRunWorkspaceService,
    private readonly planTagsRepository: PlanTagsRepository,
    private readonly readOnlyTokenService: ReadOnlyTokenService,
  ) {}

  /**
   * @description Runs one OT Loop job. Workspace preparation errors propagate (BullMQ retries); every later failure becomes a `failed` result.
   */
  async runPlanOrchestratorJob(
    params: RunOtLoopJobParams,
  ): Promise<WorkflowRunResult> {
    const { correlation, jobData, onWorktreeProvisioned, workSessionId } =
      params;
    const { planId } = jobData;
    const signal = params.signal ?? new AbortController().signal;
    const output = createPlanOutputWriter({
      executeGraphqlV2: this.executeGraphqlV2,
      planId,
    });
    const say = (message: string): void => {
      output.write({
        attempt: undefined,
        kind: LOOP_OUTPUT_KIND.LOOP,
        taskId: undefined,
        text: formatNarration(OT_LOOP_NARRATION_PREFIX, message),
      });
    };

    // Belt and braces behind the enqueue guard: a run that reached the queue some other way still
    // never provisions a worktree or works the tasks of a plan whose tasks are not code.
    const planTags = await this.planTagsRepository.listByPlanId(planId);
    const excludingTag = findRunExcludingTag(planTags.map((tag) => tag.tag));

    if (excludingTag !== undefined) {
      this.logger.warn(
        `OT Loop refused plan ${planId}: it is tagged ${excludingTag}`,
        OtLoopOrchestratorService.name,
      );
      say(
        `refused: this plan is tagged \`${excludingTag}\`, and its tasks are not coding work`,
      );
      await output.settled();

      return failed('workflow_input_required');
    }

    const workspace = await this.planRunWorkspaceService.prepare({
      correlation,
      jobData,
      onWorktreeProvisioned,
      skipMcpPreflight: true,
    });
    const cwd = workspace.workingDirectory;

    try {
      return await this.execute({
        agentConfigTrust: workspace.agentConfigTrust,
        cwd,
        output,
        params,
        run: workspace.run,
        say,
        signal,
        tuning: mergePlanRunTuningWithConfig(jobData.tuning, workspace.config),
        workSessionId,
      });
    } catch (error) {
      const message = toErrorMessage(error);

      this.logger.warn(
        `OT Loop run for plan ${planId} failed: ${message}`,
        OtLoopOrchestratorService.name,
      );
      say(`run failed: ${message}`);
      await output.settled();

      return failed('workflow_unhandled');
    }
  }

  private async execute(input: {
    readonly agentConfigTrust: AgentConfigTrust;
    readonly cwd: string;
    readonly output: PlanOutputWriter;
    readonly params: RunOtLoopJobParams;
    readonly run: {
      readonly actorUserId: string | null;
      readonly id: string;
    } | null;
    readonly say: (message: string) => void;
    readonly signal: AbortSignal;
    readonly tuning: ReturnType<typeof mergePlanRunTuningWithConfig>;
    readonly workSessionId: string | null | undefined;
  }): Promise<WorkflowRunResult> {
    const { cwd, output, params, run, say, signal, tuning } = input;
    const { correlation, jobData } = params;
    const { planId } = jobData;
    const runCommand = createPlanRunCommandRunner();

    // The worktree is authoritative: the same file the enqueue check read from the base checkout.
    const commands = await resolveOtLoopCommands({
      fs: nodeResolverFs,
      otLoop: { validationCommands: jobData.otLoop?.validationCommands },
      worktreeRoot: cwd,
    });

    if (commands.kind !== 'resolved') {
      say(commands.message);
      await output.settled();

      return failed('workflow_input_required');
    }

    const setup = this.pick(jobData.otLoop?.setupCommands, commands.setup);
    const finalValidation = this.pick(
      jobData.otLoop?.finalValidationCommands,
      commands.finalValidation,
    );
    const driver = parseDriverId(tuning.driver ?? jobData.driver ?? 'cursor');
    // The worker's tool set is resolved once per run and pre-approved on the driver, because a
    // headless run has nobody to approve an MCP call (docs/workflows/ot-loop-job.md § 14). An
    // isolated checkout gets no repo-defined servers.
    const repoAgentConfig =
      await this.planRunWorkspaceService.buildRepoAgentConfig(
        input.agentConfigTrust,
        cwd,
      );
    const { mcpServerNames } = repoAgentConfig;
    await this.planRunWorkspaceService.refuseUnlessDriverHonoursPosture({
      driver: getDriver(driver),
      planId,
      repoAgentConfig,
    });
    const runModel = toModel(tuning.model);
    const client = createOtLoopClient({
      executeGraphqlV2: this.executeGraphqlV2,
      externalRef: correlation?.queueJobId,
      output,
      planId,
      planRunId: run?.id,
      workSessionId: input.workSessionId,
    });

    if (
      mcpServerNames.length > 0 &&
      !getDriver(driver).capabilities.preApprovesMcp
    ) {
      say(
        `driver ${driver} cannot pre-approve MCP tools in a headless run, so MCP calls (${mcpServerNames.join(', ')}) are shell-only for this run`,
      );
    }

    say(
      `starting: driver=${driver}, validation from ${commands.source}; per-iteration lifecycle events are not emitted by this runner (known gap)`,
    );
    await prepareResultDir(cwd);

    const setupResult = await this.runCommands({
      commands: setup,
      cwd,
      output,
      signal,
    });

    if (setupResult.kind === 'aborted') {
      return cancelled;
    }

    if (setupResult.kind === 'red') {
      say(
        `setup failed: ${setupResult.command} exited ${setupResult.exitCode}\n${setupResult.tail}`,
      );
      await output.settled();

      return failed('workflow_unhandled');
    }

    const usage: { current: UsageLimit | undefined } = { current: undefined };
    const workerEnv = this.buildRunWorkerEnv(run?.actorUserId, say);
    const baseBranch =
      tuning.worktreeBase?.trim() || OT_LOOP_DEFAULT_BASE_BRANCH;
    // Never booted here: the first task with a `ui:` line boots it, and `finally` below stops it.
    const uiServer = this.buildUiServer({
      baseBranch,
      config: commands.uiVerification,
      cwd,
      output,
      runCommand,
      say,
      signal,
    });
    const deps = await this.buildDeps({
      client,
      commands: commands.validation,
      cwd,
      driver,
      effort: toEffort(tuning.effort),
      output,
      planId,
      planRunId: run?.id,
      repoAgentConfig,
      runCommand,
      runModel,
      say,
      signal,
      timeoutMs: toTimeoutMs(tuning.iterationTimeoutSeconds),
      uiServer,
      usage,
      workerEnv,
    });
    const reviewer = this.buildReviewer({
      cwd,
      driver,
      effort: toEffort(tuning.effort),
      output,
      planId,
      planRunId: run?.id,
      repoAgentConfig,
      timeoutMs: toTimeoutMs(tuning.iterationTimeoutSeconds),
      usage,
      workerEnv,
    });
    const onlyTaskId = jobData.mode === 'task' ? jobData.taskId : undefined;
    const uiRecords: UiVerificationRecord[] = [];
    let outcome: LoopOutcome;

    try {
      outcome = await runOtLoop({
        deps,
        maxRetries: jobData.otLoop?.maxRetries,
        mcpServerNames,
        planId,
        taskId: onlyTaskId,
        uiRecords,
      });
    } finally {
      // Every settle path (done, blocked, cancel, usage limit, a throw) stops the server it booted.
      await uiServer?.teardown();
    }

    await output.settled();

    return this.close({
      baseBranch,
      client,
      cwd,
      deps,
      finalValidation,
      maxRetries: jobData.otLoop?.maxRetries,
      mcpServerNames,
      onlyTaskId,
      outcome,
      output,
      planId,
      reviewer,
      runCommand,
      say,
      signal,
      uiRecords,
      usage: usage.current,
      workSessionId: input.workSessionId,
    });
  }

  /** A plan override wins over the repo file's list when it names any command. */
  private pick(
    override: readonly string[] | undefined,
    fromFile: readonly string[],
  ): readonly string[] {
    return override !== undefined && override.length > 0 ? override : fromFile;
  }

  private async runCommands(input: {
    readonly commands: readonly string[];
    readonly cwd: string;
    readonly output: PlanOutputWriter;
    readonly signal: AbortSignal;
  }): Promise<CommandSequenceResult> {
    if (input.commands.length === 0) {
      return { kind: 'green' };
    }

    return runCommandSequence({
      clock: systemScheduleClock,
      commands: input.commands,
      cwd: input.cwd,
      onOutput: ({ text }) => {
        input.output.write({
          attempt: undefined,
          kind: LOOP_OUTPUT_KIND.VALIDATION,
          taskId: undefined,
          text,
        });
      },
      signal: input.signal,
      spawn: spawnShellCommand,
      timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
  }

  /**
   * @description The worker's env for this run (§ 2, prevention): a read-only OT token minted for
   * the run's actor user, or, when the run has none (a system or service-account run), the
   * placeholder that gives the worker no OT access. Never the full credential.
   */
  private buildRunWorkerEnv(
    actorUserId: string | null | undefined,
    say: (message: string) => void,
  ): Record<string, string> {
    if (actorUserId === null || actorUserId === undefined) {
      say(
        `the worker gets no OT credential: this run has no actor user to scope a read-only token to`,
      );

      return buildWorkerEnv(undefined);
    }

    return buildWorkerEnv(this.readOnlyTokenService.sign(actorUserId));
  }

  private async buildDeps(input: {
    readonly driver: DriversValue;
    readonly client: LoopClient;
    readonly commands: readonly string[];
    readonly cwd: string;
    readonly effort: DriverReasoningEffortsValue | undefined;
    readonly output: PlanOutputWriter;
    readonly planId: string;
    readonly planRunId: string | undefined;
    readonly repoAgentConfig: DriverRepoAgentConfig;
    readonly runCommand: PlanRunCommandRunner;
    readonly runModel: string | undefined;
    readonly say: (message: string) => void;
    readonly signal: AbortSignal;
    readonly timeoutMs: number | undefined;
    readonly uiServer: UiServerController | undefined;
    readonly usage: { current: UsageLimit | undefined };
    readonly workerEnv: Readonly<Record<string, string>>;
  }): Promise<LoopDeps> {
    const { cwd, output, planId, runCommand, signal } = input;
    const modelFor = await this.buildModelRouter(input);
    const driver = getDriver(input.driver);

    return {
      cancel: {
        isCancelled: async () => {
          if (signal.aborted) {
            return true;
          }

          try {
            return (
              (await this.planRunsRepository.readCancelRequested(planId)) !==
              null
            );
          } catch {
            // A transient read failure is "not cancelled".
            return false;
          }
        },
        signal,
      },
      client: input.client,
      clock: { now: () => Date.now() },
      git: createLoopGit({
        cwd,
        lint: createCommitlintLinter({ cwd, runCommand }),
        runCommand,
      }),
      modelFor,
      ui: input.uiServer,
      validator: createCommandValidator({
        clock: systemScheduleClock,
        commands: input.commands,
        cwd,
        onChunk: (chunk) => {
          output.write({
            attempt: chunk.attempt,
            kind: LOOP_OUTPUT_KIND.VALIDATION,
            taskId: chunk.taskId,
            text: chunk.text,
          });
        },
        spawn: spawnShellCommand,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
      }),
      worker: createOtLoopWorkerRunner({
        cwd,
        driver,
        effort: input.effort,
        env: input.workerEnv,
        onUsageLimit: (usageLimit) => {
          input.usage.current = usageLimit;
        },
        output,
        planId,
        planRunId: input.planRunId,
        pluginDirs: this.hookPluginDirs(driver),
        repoAgentConfig: input.repoAgentConfig,
        runDriver: runDriverAsync,
        timeoutMs: input.timeoutMs,
      }),
    };
  }

  /**
   * @description The lazily booted UI server (§ 14) over this run's ports, or `undefined` when the
   * repo declares no `uiVerification` (every `ui:` task is then `unavailable`).
   */
  private buildUiServer(input: {
    readonly baseBranch: string;
    readonly config: UiVerificationConfig | undefined;
    readonly cwd: string;
    readonly output: PlanOutputWriter;
    readonly runCommand: PlanRunCommandRunner;
    readonly say: (message: string) => void;
    readonly signal: AbortSignal;
  }): UiServerController | undefined {
    const { baseBranch, config, cwd, output, runCommand, say, signal } = input;

    if (config === undefined) {
      return undefined;
    }

    // `serve.stop` must run after a cancel too, so it never sees the run's abort signal.
    const stopSignal = new AbortController().signal;

    return createUiServerController({
      config,
      ports: {
        branchAddsMigration: () => {
          return branchAddsMigration({ baseBranch, cwd, runCommand });
        },
        clock: systemUiClock,
        ensureDir: async (path) => {
          await mkdir(path, { recursive: true });
        },
        probe: probeUrl,
        resolveUiPort: () => {
          return resolveUiPort({ fs: nodeResolverFs, worktreeRoot: cwd });
        },
        runStart: (commands) => {
          return this.runCommands({ commands, cwd, output, signal });
        },
        runStop: (commands) => {
          return this.runCommands({
            commands,
            cwd,
            output,
            signal: stopSignal,
          });
        },
        say,
        signIn: createPlaywrightUiSignIn(process.env),
      },
      readyTimeoutMs: UI_READY_TIMEOUT_MS,
      signal,
      worktreeRoot: cwd,
    });
  }

  /**
   * @description OT's hook payloads: without them the in-worker plan-inbox claim never runs, so a
   * STEER cannot reach the worker mid-attempt.
   */
  private hookPluginDirs(
    driver: ReturnType<typeof getDriver>,
  ): readonly string[] {
    return resolveHookPluginDirs(
      driver.pluginDirRels === undefined
        ? {}
        : { payloadRels: driver.pluginDirRels },
    );
  }

  /** @description The convention reviewer (§ 13): the worker's driver, env, hooks and posture, one pass per call. */
  private buildReviewer(input: {
    readonly cwd: string;
    readonly driver: DriversValue;
    readonly effort: DriverReasoningEffortsValue | undefined;
    readonly output: PlanOutputWriter;
    readonly planId: string;
    readonly planRunId: string | undefined;
    readonly repoAgentConfig: DriverRepoAgentConfig;
    readonly timeoutMs: number | undefined;
    readonly usage: { current: UsageLimit | undefined };
    readonly workerEnv: Readonly<Record<string, string>>;
  }): ConventionReviewer {
    const driver = getDriver(input.driver);

    return createOtLoopReviewRunner({
      cwd: input.cwd,
      driver,
      effort: input.effort,
      env: input.workerEnv,
      onUsageLimit: (usageLimit) => {
        input.usage.current = usageLimit;
      },
      output: input.output,
      planId: input.planId,
      planRunId: input.planRunId,
      pluginDirs: this.hookPluginDirs(driver),
      repoAgentConfig: input.repoAgentConfig,
      runDriver: runDriverAsync,
      timeoutMs: input.timeoutMs,
    });
  }

  /**
   * @description Per-task model routing (§ 8). The policy is read from the OpenThrottle root, never
   * the worktree: a foreign repo has no `skills/` directory. An unreadable policy or a missing
   * root falls back to the run's own model, said in plan output.
   */
  private async buildModelRouter(input: {
    readonly driver: string;
    readonly runModel: string | undefined;
    readonly say: (message: string) => void;
  }): Promise<LoopDeps['modelFor']> {
    const { driver, runModel, say } = input;
    const root = getOpenThrottleRoot(process.env);
    const policy: ModelRoutingPolicy | undefined =
      root === undefined ? undefined : await this.readPolicy(root, say);

    if (policy === undefined) {
      return () => runModel;
    }

    const router = await createModelRouter({
      discoverModels: async () => {
        const discovery = await discoverAgentClis();

        return (
          discovery.agents.find((agent) => agent.driver === driver)?.models ??
          []
        );
      },
      policy,
      runModel,
    });

    return router.modelFor;
  }

  private async readPolicy(
    root: string,
    say: (message: string) => void,
  ): Promise<ModelRoutingPolicy | undefined> {
    const result = await readModelRoutingPolicyFromRoot(root);

    if (result.kind === 'invalid') {
      say(`model routing disabled, using the run model: ${result.reason}`);

      return undefined;
    }

    return result.policy;
  }

  /**
   * @description Maps the loop's outcome to a `WorkflowRunResult` (docs § 1): cancelled and
   * usage-limited pass through, a failed loop is `failed`, and complete or tasks-blocked first runs
   * the whole-plan validation and the convention review (§ 13), writes the plan's final status,
   * then finalizes (push + draft PR).
   */
  private async close(input: CloseInput): Promise<WorkflowRunResult> {
    const { outcome, planId, say } = input;
    const unfinished = await this.settleUnfinished(input, outcome);

    if (unfinished !== undefined || !isClosable(outcome)) {
      return unfinished ?? failed('workflow_unhandled');
    }

    const closing = await this.runFinalValidation(input, outcome);

    if (closing === 'aborted') {
      return cancelled;
    }

    const review = await this.reviewConventions(input, closing);

    if (review.kind === 'return') {
      return review.result;
    }

    const { conventionReview } = review;

    say(summarizeConventionReview(conventionReview));

    const blocked = review.closing.kind === 'tasks_blocked';

    // Task-centric runs settle the plan through the processor's backstop: one task says nothing
    // about whether the plan is finished.
    if (input.onlyTaskId === undefined) {
      await this.writePlanStatus(input, blocked);
    }

    const tasks = await input.client.listTasks(planId);
    const taskIds = tasks
      .filter(
        (task) =>
          task.status === LOOP_TASK_STATUS.COMPLETED &&
          (input.onlyTaskId === undefined || task.id === input.onlyTaskId),
      )
      .sort(compareByOrder)
      .map((task) => task.id);
    const draftDir = await preparePlanRunPrDraftDir({
      cwd: input.cwd,
      runCommand: input.runCommand,
    });
    const finalized = await finalizeOtLoopRun({
      baseBranch: input.baseBranch,
      cwd: input.cwd,
      draftDir,
      onChunk: (chunk) => {
        input.output.write({
          attempt: undefined,
          kind: LOOP_OUTPUT_KIND.LOOP,
          taskId: undefined,
          text: chunk.data,
        });
      },
      outcome: blocked ? 'tasks_blocked' : 'complete',
      planId,
      port: createOtLoopFinalizePort({
        executeGraphqlV2: this.executeGraphqlV2,
      }),
      review: conventionReview,
      runCommand: input.runCommand,
      squashSubject: undefined,
      taskIds,
      uiVerifications: input.uiRecords,
    });

    await input.output.settled();

    return finalized;
  }

  /** @description The outcomes that end the run without a PR: cancelled, usage-limited and failed. `undefined` for a closable one. */
  private async settleUnfinished(
    input: Pick<CloseInput, 'output' | 'say' | 'usage'>,
    outcome: LoopOutcome,
  ): Promise<WorkflowRunResult | undefined> {
    if (outcome.kind === 'cancelled') {
      return cancelled;
    }

    if (outcome.kind === 'usage_limited') {
      return {
        exitCode: 0,
        reason: 'workflow_usage_limited',
        status: 'finished',
        usageLimit: input.usage ?? { rateLimitType: null, resetsAt: null },
      };
    }

    if (outcome.kind === 'failed') {
      input.say(`loop failed: ${outcome.reason}`);
      await input.output.settled();

      return failed('workflow_unhandled');
    }

    return undefined;
  }

  /**
   * @description The convention review (§ 13), after a green final validation and only for a whole
   * plan with commits and a review skill; every other case is a `skipped` report. Fix findings
   * reopen the plan and re-run the loop and the final validation inside `runConventionReview`; the
   * outcome that comes back is mapped through the normal close branches.
   */
  private async reviewConventions(
    input: CloseInput,
    closing: ClosableOutcome,
  ): Promise<ReviewStep> {
    const skipped = (reason: string): ReviewStep => {
      return {
        closing,
        conventionReview: { kind: 'skipped', reason },
        kind: 'close',
      };
    };

    if (closing.kind === 'tasks_blocked') {
      return skipped(`the plan ended with blocked tasks`);
    }

    if (input.onlyTaskId !== undefined) {
      return skipped(`this run is scoped to one task`);
    }

    const skillPath = await findReviewSkillPath({
      fs: nodeResolverFs,
      worktreeRoot: input.cwd,
    });

    if (skillPath === undefined) {
      return skipped(`no ot-code-review skill in this checkout`);
    }

    const base = await resolveReviewMergeBase({
      baseBranch: input.baseBranch,
      cwd: input.cwd,
      runCommand: input.runCommand,
    });

    if (base.kind === 'skipped') {
      return skipped(base.reason);
    }

    return this.runReview(input, {
      mergeBase: base.mergeBase,
      skillPath,
    });
  }

  private async runReview(
    input: CloseInput,
    review: { readonly mergeBase: string; readonly skillPath: string },
  ): Promise<ReviewStep> {
    const { cwd, deps, planId, runCommand } = input;
    const blocked: { ids: readonly string[] } = { ids: [] };
    const result = await runConventionReview({
      deps,
      mergeBase: review.mergeBase,
      planId,
      rerunFinalValidation: async () => {
        const rerun = await this.runFinalValidation(input, {
          completedTaskIds: [],
          kind: 'complete',
        });

        if (rerun === 'aborted') {
          return 'aborted';
        }

        if (rerun.kind === 'tasks_blocked') {
          blocked.ids = rerun.blockedTaskIds;

          return 'red';
        }

        return 'green';
      },
      rerunLoop: async () => {
        const outcome = await runOtLoop({
          deps,
          maxRetries: input.maxRetries,
          mcpServerNames: input.mcpServerNames,
          planId,
          taskId: undefined,
          uiRecords: input.uiRecords,
        });

        await input.output.settled();

        return outcome;
      },
      resetTree: (sha) => resetWorktreeTo({ cwd, runCommand, sha }),
      reviewer: input.reviewer,
      signal: input.signal,
      skillPath: review.skillPath,
    });
    const conventionReview = result.report;

    await input.output.settled();

    if (result.kind === 'final_validation_red') {
      return {
        closing: { blockedTaskIds: blocked.ids, kind: 'tasks_blocked' },
        conventionReview,
        kind: 'close',
      };
    }

    if (result.kind === 'unchanged') {
      return {
        closing: { completedTaskIds: [], kind: 'complete' },
        conventionReview,
        kind: 'close',
      };
    }

    if (isClosable(result.outcome)) {
      return {
        closing: result.outcome,
        conventionReview,
        kind: 'close',
      };
    }

    return {
      kind: 'return',
      result:
        (await this.settleUnfinished(input, result.outcome)) ??
        failed('workflow_unhandled'),
    };
  }

  /**
   * @description A complete plan runs the final validation (§ 6). Red creates a BLOCKED task carrying
   * the tail, so the three-way close ends the plan BLOCKED and the PR stays a draft.
   */
  private async runFinalValidation(
    input: {
      readonly cwd: string;
      readonly finalValidation: readonly string[];
      readonly output: PlanOutputWriter;
      readonly planId: string;
      readonly say: (message: string) => void;
      readonly signal: AbortSignal;
      readonly workSessionId: string | null | undefined;
    },
    outcome: Extract<LoopOutcome, { kind: 'complete' | 'tasks_blocked' }>,
  ): Promise<
    'aborted' | Extract<LoopOutcome, { kind: 'complete' | 'tasks_blocked' }>
  > {
    if (outcome.kind !== 'complete' || input.finalValidation.length === 0) {
      return outcome;
    }

    input.say(`final validation: ${input.finalValidation.length} command(s)`);

    const result = await this.runCommands({
      commands: input.finalValidation,
      cwd: input.cwd,
      output: input.output,
      signal: input.signal,
    });

    if (result.kind === 'aborted') {
      return 'aborted';
    }

    if (result.kind === 'green') {
      return outcome;
    }

    const created = await this.executeGraphqlV2(
      CreateTaskDocument,
      {
        input: {
          category: OT_LOOP_FINAL_VALIDATION_TASK_CATEGORY,
          description: buildFinalValidationDescription(result),
          planId: input.planId,
          status: LOOP_TASK_STATUS.BLOCKED,
          title: OT_LOOP_FINAL_VALIDATION_TASK_TITLE,
        },
      },
      buildSessionOptions(input.workSessionId),
    );

    input.say(
      `final validation failed: ${labelForCommand(result.command)} exited ${result.exitCode}: ${firstErrorLine(result.tail)}; the plan will end BLOCKED`,
    );

    return { blockedTaskIds: [created.createTask.id], kind: 'tasks_blocked' };
  }

  /**
   * @description Writes the plan's final status through the worker GraphQL path (`updatePlan` over
   * the worker GraphQL): BLOCKED when any task is, else COMPLETED. Best effort: the processor's
   * `settlePlanLeftOpenByRun` is the backstop, so a rejected write is reported, not fatal.
   */
  private async writePlanStatus(
    input: {
      readonly client: LoopClient;
      readonly output: PlanOutputWriter;
      readonly planId: string;
      readonly say: (message: string) => void;
    },
    blocked: boolean,
  ): Promise<void> {
    const status = blocked
      ? LOOP_PLAN_STATUS.BLOCKED
      : LOOP_PLAN_STATUS.COMPLETED;

    try {
      await input.client.updatePlanStatus({ planId: input.planId, status });
    } catch (error) {
      const message = toErrorMessage(error);

      input.say(`could not set the plan ${status}: ${message}`);
    }
  }
}
