import type { LoopTaskStatusValue } from '../../data/loop.ts';
import type {
  GitCommitResult,
  GitHeadState,
  LoopDeps,
  LoopFollowUp,
  LoopInboxMessage,
  LoopTask,
  ValidationResult,
  WorkerAttemptInput,
  WorkerAttemptResult,
  WorkerVerification,
} from '../../types/loop.ts';
import type {
  ConventionReviewer,
  ReviewFinding,
  ReviewPassInput,
  ReviewPassResult,
} from '../../types/review.ts';
export const GOOD_REASON = `Implemented the whole thing and its tests, as asked.`;

export const makeTask = (
  id: string,
  overrides: Partial<LoopTask> = {},
): LoopTask => {
  return {
    category: null,
    createdAt: `2026-11-09T00:00:00.${id.padStart(3, '0')}Z`,
    description: `A description that is comfortably longer than the thin task threshold for ${id}.`,
    id,
    requirements: [],
    sortOrder: Number(id),
    status: 'PENDING',
    title: `Task ${id}`,
    ...overrides,
  };
};

export const done = (
  overrides: Partial<{
    commitMessage: string | null;
    followUps: readonly LoopFollowUp[];
    status: 'blocked' | 'done' | 'skipped';
    verification: WorkerVerification | undefined;
  }> = {},
): WorkerAttemptResult => {
  return {
    kind: 'ok',
    result: {
      commitMessage: 'feat(x): do it',
      followUps: [],
      reason: GOOD_REASON,
      status: 'done',
      verification: undefined,
      ...overrides,
    },
  };
};

export type WorkerScript = (
  input: WorkerAttemptInput,
  world: FakeWorld,
) => Promise<WorkerAttemptResult> | WorkerAttemptResult;

export interface FakeWorld {
  readonly abort: AbortController;
  cancelAfterPolls: number;
  commitResults: GitCommitResult[];
  /** Messages delivered to the run, as the server lists them; claims append to it. */
  readonly delivered: LoopInboxMessage[];
  readonly deps: LoopDeps;
  head: GitHeadState;
  inbox: string[][];
  readonly log: string[];
  readonly narrations: {
    readonly attempt: number | undefined;
    readonly message: string;
    readonly taskId: string | undefined;
  }[];
  planStatus: string;
  readonly sessions: {
    readonly id: string;
    readonly model: string | undefined;
    readonly taskId: string;
  }[];
  readonly tasks: Map<string, LoopTask>;
  validations: ValidationResult[];
  readonly validatorAttempts: number[];
  readonly violations: string[];
  workerInputs: WorkerAttemptInput[];
}

export interface FakeWorldOptions {
  readonly commitResults?: GitCommitResult[];
  readonly inbox?: string[][];
  readonly tasks: readonly LoopTask[];
  readonly validations?: ValidationResult[];
  readonly worker?: WorkerScript;
}

export const makeWorld = (options: FakeWorldOptions): FakeWorld => {
  const abort = new AbortController();
  const tasks = new Map(options.tasks.map((task) => [task.id, task]));
  const log: string[] = [];
  let sessionCounter = 0;
  let claimCounter = 0;
  let polls = 0;
  const script: WorkerScript = options.worker ?? (() => done());

  const world: FakeWorld = {
    abort,
    cancelAfterPolls: Number.POSITIVE_INFINITY,
    commitResults: options.commitResults ?? [],
    delivered: [],
    deps: {
      cancel: {
        isCancelled: () => {
          polls += 1;

          return Promise.resolve(polls > world.cancelAfterPolls);
        },
        signal: abort.signal,
      },
      client: {
        claimInbox: ({ taskId }) => {
          log.push(`claim:${taskId}`);

          const messages = (world.inbox.shift() ?? []).map((body) => {
            claimCounter += 1;

            return { body, id: `claimed-${claimCounter}` };
          });

          world.delivered.push(...messages);

          return Promise.resolve(messages);
        },
        createFollowUps: ({ followUps }) => {
          log.push(`followups:${followUps.map((f) => f.title).join('|')}`);

          return Promise.resolve();
        },
        endWorkSession: (sessionId) => {
          log.push(`end-session:${sessionId}`);

          return Promise.resolve();
        },
        getPlanStatus: () => Promise.resolve(world.planStatus),
        listRunDeliveredMessages: () => Promise.resolve([...world.delivered]),
        listTasks: () => Promise.resolve([...tasks.values()]),
        narrate: (entry) => {
          world.narrations.push(entry);

          return Promise.resolve();
        },
        startWorkSession: ({ model, taskId }) => {
          sessionCounter += 1;

          const id = `s${sessionCounter}`;

          world.sessions.push({ id, model, taskId });
          log.push(`start-session:${id}:${taskId}`);

          return Promise.resolve(id);
        },
        updatePlanStatus: ({ status }) => {
          log.push(`plan:${status}`);
          world.planStatus = status;

          return Promise.resolve();
        },
        updateTask: ({ status, taskId }) => {
          const current = tasks.get(taskId);

          if (current === undefined) {
            return Promise.reject(new Error(`no task ${taskId}`));
          }

          if (status === 'IN_PROGRESS') {
            const other = [...tasks.values()].find(
              (task) => task.id !== taskId && task.status === 'IN_PROGRESS',
            );

            if (other !== undefined) {
              world.violations.push(
                `${taskId} started while ${other.id} IN_PROGRESS`,
              );
            }
          }

          tasks.set(taskId, { ...current, status });
          log.push(`task:${taskId}:${status}`);

          return Promise.resolve();
        },
      },
      clock: { now: () => 1_000 },
      git: {
        commit: () => {
          log.push('commit');

          return Promise.resolve(
            world.commitResults.shift() ?? { kind: 'committed', sha: 'c1' },
          );
        },
        discardTaskChanges: ({ taskId }) => {
          log.push(`discard:${taskId}`);

          return Promise.resolve({ statSummary: '' });
        },
        head: () => Promise.resolve(world.head),
        restoreHead: (head) => {
          log.push(`restore:${head.sha}`);
          world.head = head;

          return Promise.resolve();
        },
      },
      modelFor: (task) =>
        task.category === 'hard' ? 'big-model' : 'small-model',
      ui: undefined,
      validator: {
        validate: ({ attempt }) => {
          log.push('validate');
          world.validatorAttempts.push(attempt);

          return Promise.resolve(
            world.validations.shift() ?? { kind: 'green' },
          );
        },
      },
      worker: {
        run: async (input) => {
          log.push(`work:${input.task.id}`);
          world.workerInputs.push(input);

          return script(input, world);
        },
      },
    },
    head: { branch: 'run', sha: 'start' },
    inbox: options.inbox ?? [],
    log,
    narrations: [],
    planStatus: 'IN_PROGRESS',
    sessions: [],
    tasks,
    validations: options.validations ?? [],
    validatorAttempts: [],
    violations: [],
    workerInputs: [],
  };

  return world;
};

export const statusOf = (
  world: FakeWorld,
  id: string,
): LoopTaskStatusValue | undefined => {
  return world.tasks.get(id)?.status;
};

export const makeFinding = (
  id: string,
  overrides: Partial<ReviewFinding> = {},
): ReviewFinding => {
  return {
    id,
    location: `src/${id}.ts:1`,
    message: `message for ${id}`,
    rule: 'docs/rule.md#x',
    severity: 'fix_before_pr',
    ...overrides,
  };
};

export const reviewed = (
  findings: readonly ReviewFinding[] = [],
  outOfScope: readonly string[] = [],
): ReviewPassResult => {
  return {
    kind: 'ok',
    result: {
      findings,
      outOfScope,
      reason: 'Reviewed it.',
      status: 'reviewed',
    },
  };
};

export interface FakeReviewer extends ConventionReviewer {
  readonly inputs: ReviewPassInput[];
}

/** @description A reviewer that plays one scripted result per pass; `onPass` can misbehave. */
export const makeReviewer = (
  results: readonly ReviewPassResult[],
  onPass: (pass: 1 | 2) => void = () => undefined,
): FakeReviewer => {
  const queue = [...results];
  const inputs: ReviewPassInput[] = [];

  return {
    inputs,
    review: (input) => {
      inputs.push(input);
      onPass(input.pass);

      return Promise.resolve(queue.shift() ?? { kind: 'missing' });
    },
  };
};
