/**
 * End to end over a real git repo and a local bare `origin`: OT Loop runs a task that introduces a
 * convention break, the convention review finds it, fix tasks reopen the plan, the second pass
 * re-checks the file on disk, and the finalize step squashes, pushes and drafts the PR. Only the
 * agent CLI (worker, reviewer) and `gh` are stubbed; docs/workflows/ot-loop-job.md § 13.
 */

import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  LoopClient,
  LoopDeps,
  LoopFollowUp,
  LoopTask,
  WorkerAttemptInput,
  WorkerAttemptResult,
} from '../../types/loop.ts';
import type {
  ConventionReviewer,
  ConventionReviewRunResult,
  ReviewFinding,
} from '../../types/review.ts';
import type { WorkflowRunResult } from '../../types/workflow-run-result.ts';
import { createCommitlintLinter } from '../commit.ts';
import { createLoopGit } from '../createLoopGit.ts';
import { finalizeOtLoopRun } from '../finalizeOtLoopRun.ts';
import { runConventionReview } from '../runConventionReview.ts';
import { runOtLoop } from '../runOtLoop.ts';
import { prepareResultDir } from '../worker-result.ts';
import {
  createRecordingPort,
  createRecordingRunner,
  createRemoteFixture,
  git,
  GIT_FIXTURE_TIMEOUT_MS,
  writeRepoFile,
} from './git-fixtures.ts';
import { done, makeFinding, makeTask, reviewed } from './loop-fakes.ts';

const PLAN_ID = '8a529290-0000-4000-8000-000000000001';
const TASK_1 = '11111111-1111-4111-8111-111111111111';
const FIX_TASK_PREFIX = 'Fix review finding dup-02';
const GUARD_FILE = 'src/guard.ts';
const HAND_ROLLED = `const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;\n`;
const IMPORTED = `export { isRecord } from '@openthrottle/nodejs-utils';\n`;
const PR_URL = 'https://github.com/acme/repo/pull/7';

const DUP_FINDING: ReviewFinding = makeFinding('dup-02', {
  location: `${GUARD_FILE}:1`,
  message: `Import isRecord from @openthrottle/nodejs-utils instead of hand-rolling it.`,
  rule: 'docs/monorepo/code-style.md#shared-helpers-come-from-nodejs-utils',
});
const SUGGESTION: ReviewFinding = makeFinding('name-03', {
  location: `${GUARD_FILE}:1`,
  message: `Name the guard module for its subject.`,
  rule: 'docs/monorepo/code-style.md#naming-conventions',
  severity: 'suggestion',
});

interface CapturedPr {
  readonly args: readonly string[];
  readonly body: string;
  readonly title: string;
}

interface Scenario {
  readonly captured: CapturedPr[];
  readonly clientLog: {
    readonly planStatuses: string[];
    readonly tasks: Map<string, LoopTask>;
  };
  readonly cwd: string;
  readonly deps: LoopDeps;
  readonly finalize: (
    result: ConventionReviewRunResult,
    taskIds: readonly string[],
  ) => Promise<WorkflowRunResult>;
  readonly ghCalls: string[][];
  readonly origin: string;
  readonly review: () => Promise<ConventionReviewRunResult>;
  readonly reviewerSaw: { junkInPass2: boolean; passes: number[] };
  readonly runLoop: () => ReturnType<typeof runOtLoop>;
}

/** @description A stateful fake OT: tasks it is asked to create show up in later `listTasks` calls. */
const createClient = (
  tasks: Map<string, LoopTask>,
  planStatuses: string[],
): LoopClient => {
  let sessions = 0;

  return {
    claimInbox: () => Promise.resolve([]),
    createFollowUps: ({ followUps }) => {
      followUps.forEach((followUp: LoopFollowUp) => {
        const next = tasks.size + 1;
        const id = `00000000-0000-4000-8000-${String(next).padStart(12, '0')}`;

        tasks.set(
          id,
          makeTask(String(next), {
            category: followUp.category,
            description: followUp.description,
            id,
            status: 'PENDING',
            title: followUp.title,
          }),
        );
      });

      return Promise.resolve();
    },
    endWorkSession: () => Promise.resolve(),
    getPlanStatus: () => Promise.resolve('IN_PROGRESS'),
    listRunDeliveredMessages: () => Promise.resolve([]),
    listTasks: () => Promise.resolve([...tasks.values()]),
    narrate: () => Promise.resolve(),
    startWorkSession: () => {
      sessions += 1;

      return Promise.resolve(`session-${sessions}`);
    },
    updatePlanStatus: ({ status }) => {
      planStatuses.push(status);

      return Promise.resolve();
    },
    updateTask: ({ status, taskId }) => {
      const current = tasks.get(taskId);

      if (current === undefined) {
        return Promise.reject(new Error(`no task ${taskId}`));
      }

      tasks.set(taskId, { ...current, status });

      return Promise.resolve();
    },
  };
};

/** @description Seeds `main` (package.json, src/) on the bare origin and checks out the run branch. */
const seedRepo = async (cwd: string): Promise<void> => {
  await git(cwd, ['checkout', '-q', 'main']);
  await writeRepoFile(
    cwd,
    'package.json',
    `${JSON.stringify({ name: 'seed', version: '1.0.0' }, null, 2)}\n`,
  );
  await writeRepoFile(cwd, 'src/index.ts', `export const seed = true;\n`);
  await git(cwd, ['add', '-A']);
  await git(cwd, ['commit', '-q', '-m', 'chore: seed package and src']);
  await git(cwd, ['push', '-q', 'origin', 'main']);
  await git(cwd, ['checkout', '-q', '-B', 'plan/loop']);
};

const createScenario = async (options: {
  readonly workerFixes: boolean;
}): Promise<Scenario> => {
  const fixture = await createRemoteFixture();
  const cwd = fixture.work;

  await seedRepo(cwd);

  const captured: CapturedPr[] = [];
  const ghCalls: string[][] = [];
  const recording = createRecordingRunner((call) => {
    if (call.command !== 'gh') {
      return Promise.resolve(undefined);
    }

    ghCalls.push([...call.args]);

    if (call.args[0] !== 'pr' || call.args[1] !== 'create') {
      return Promise.resolve(undefined);
    }

    const bodyFile = call.args[call.args.indexOf('--body-file') + 1];
    const title = call.args[call.args.indexOf('--title') + 1];

    return readFile(bodyFile ?? '', 'utf8').then((body) => {
      captured.push({ args: call.args, body, title: title ?? '' });

      return { exitCode: 0, stderr: '', stdout: `${PR_URL}\n` };
    });
  });
  const { runCommand } = recording;
  const planStatuses: string[] = [];
  const tasks = new Map<string, LoopTask>([
    [
      TASK_1,
      makeTask('1', {
        description: `Add a payload guard that narrows unknown input to a record before the handlers read it.`,
        id: TASK_1,
        title: 'Add a payload guard',
      }),
    ],
  ]);
  const abort = new AbortController();
  const worker = async (
    input: WorkerAttemptInput,
  ): Promise<WorkerAttemptResult> => {
    const isFix = input.task.title.startsWith(FIX_TASK_PREFIX);

    await prepareResultDir(cwd);

    if (!isFix) {
      await writeRepoFile(cwd, GUARD_FILE, HAND_ROLLED);
    } else if (options.workerFixes) {
      await writeRepoFile(cwd, GUARD_FILE, IMPORTED);
    }

    await writeFile(
      join(cwd, '.ot-loop/result.json'),
      JSON.stringify({ status: 'done' }),
      'utf8',
    );

    return done({
      commitMessage: isFix
        ? 'refactor(guard): import isRecord from nodejs-utils'
        : 'feat(guard): add a payload guard',
    });
  };
  const deps: LoopDeps = {
    cancel: { isCancelled: () => Promise.resolve(false), signal: abort.signal },
    client: createClient(tasks, planStatuses),
    clock: { now: () => 1_000 },
    git: createLoopGit({
      cwd,
      lint: createCommitlintLinter({ cwd, runCommand }),
      runCommand,
    }),
    modelFor: () => undefined,
    ui: undefined,
    validator: { validate: () => Promise.resolve({ kind: 'green' }) },
    worker: { run: worker },
  };
  const runLoop = () => {
    return runOtLoop({
      deps,
      maxRetries: undefined,
      mcpServerNames: [],
      planId: PLAN_ID,
      taskId: undefined,
      uiRecords: [],
    });
  };

  // The server's resetWorktreeTo, as the two git commands it runs (keeps the ignored .ot-loop/).
  const resetTree = async (sha: string): Promise<void> => {
    await runCommand({ args: ['reset', '--hard', sha], command: 'git', cwd });
    await runCommand({ args: ['clean', '-fd'], command: 'git', cwd });
  };
  const reviewerSaw: Scenario['reviewerSaw'] = {
    junkInPass2: false,
    passes: [],
  };
  const reviewer: ConventionReviewer = {
    review: async (input) => {
      reviewerSaw.passes.push(input.pass);

      if (input.pass === 1) {
        // Misbehave: an untracked file and an uncommitted edit; the read-only guard must undo both.
        await writeRepoFile(cwd, 'junk.txt', 'junk\n');
        await appendFile(join(cwd, GUARD_FILE), '// reviewer tampering\n');

        return reviewed([DUP_FINDING, SUGGESTION], []);
      }

      // Pass 2 genuinely re-checks the tree on disk.
      const source = await readFile(join(cwd, GUARD_FILE), 'utf8');
      const junk = await readFile(join(cwd, 'junk.txt'), 'utf8').catch(
        () => undefined,
      );

      reviewerSaw.junkInPass2 = junk !== undefined;

      return source.includes('isRecord = (')
        ? reviewed([DUP_FINDING, SUGGESTION], [])
        : reviewed([SUGGESTION], []);
    },
  };
  const review = async (): Promise<ConventionReviewRunResult> => {
    const mergeBase = await git(cwd, ['merge-base', 'HEAD', 'origin/main']);

    return runConventionReview({
      deps,
      mergeBase,
      planId: PLAN_ID,
      rerunFinalValidation: () => Promise.resolve('green'),
      rerunLoop: runLoop,
      resetTree,
      reviewer,
      signal: abort.signal,
      skillPath: 'skills/ot-code-review/SKILL.md',
    });
  };
  const finalize = (
    result: ConventionReviewRunResult,
    taskIds: readonly string[],
  ): Promise<WorkflowRunResult> => {
    return finalizeOtLoopRun({
      baseBranch: 'main',
      cwd,
      draftDir: undefined,
      onChunk: undefined,
      outcome: 'complete',
      planId: PLAN_ID,
      port: createRecordingPort().port,
      review: result.report,
      runCommand,
      squashSubject: undefined,
      taskIds,
      uiVerifications: [],
    });
  };

  return {
    captured,
    clientLog: { planStatuses, tasks },
    cwd,
    deps,
    finalize,
    ghCalls,
    origin: fixture.origin,
    review,
    reviewerSaw,
    runLoop,
  };
};

const fixTaskOf = (scenario: Scenario): LoopTask | undefined => {
  return [...scenario.clientLog.tasks.values()].find((task) => {
    return task.title.startsWith(FIX_TASK_PREFIX);
  });
};

const commitBodies = (cwd: string): Promise<string> => {
  return git(cwd, ['log', '--format=%B', 'origin/main..HEAD']);
};

describe(
  'convention review end to end',
  { timeout: GIT_FIXTURE_TIMEOUT_MS },
  () => {
    beforeEach(() => {
      vi.stubEnv('GIT_CONFIG_GLOBAL', '/dev/null');
      vi.stubEnv('GIT_CONFIG_SYSTEM', '/dev/null');
    });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('fixes a seeded convention break, re-checks it and lands one squashed draft PR', async () => {
      const scenario = await createScenario({ workerFixes: true });
      const { cwd } = scenario;
      const outcome = await scenario.runLoop();

      expect(outcome).toMatchObject({ kind: 'complete' });
      expect(await git(cwd, ['rev-list', '--count', 'origin/main..HEAD'])).toBe(
        '1',
      );
      expect(await commitBodies(cwd)).toContain(`Task-Id: ${TASK_1}`);
      expect(await readFile(join(cwd, GUARD_FILE), 'utf8')).toContain(
        'isRecord = (',
      );

      const result = await scenario.review();
      const fixTask = fixTaskOf(scenario);

      // Plan reopened, one refactor fix task, completed and committed under its own Task-Id.
      expect(scenario.clientLog.planStatuses).toEqual([
        'PENDING',
        'IN_PROGRESS',
      ]);
      expect(fixTask).toMatchObject({
        category: 'refactor',
        status: 'COMPLETED',
      });
      expect(scenario.clientLog.tasks.size).toBe(2);
      expect(await commitBodies(cwd)).toContain(`Task-Id: ${fixTask?.id}`);
      expect(await git(cwd, ['rev-list', '--count', 'origin/main..HEAD'])).toBe(
        '2',
      );

      // The read-only guard undid the reviewer's tampering; pass 2 saw a clean tree.
      expect(scenario.reviewerSaw.passes).toEqual([1, 2]);
      expect(scenario.reviewerSaw.junkInPass2).toBe(false);
      expect(await git(cwd, ['status', '--porcelain'])).toBe('');
      expect(await readFile(join(cwd, GUARD_FILE), 'utf8')).toBe(IMPORTED);
      expect(result).toMatchObject({
        kind: 'loop',
        outcome: { kind: 'complete' },
        report: { kind: 'reviewed', stillFiring: [] },
      });

      const finalized = await scenario.finalize(result, [
        TASK_1,
        fixTask?.id ?? '',
      ]);
      const [pr] = scenario.captured;

      expect(finalized).toMatchObject({ prNumber: 7, status: 'finished' });
      expect(
        await git(scenario.origin, ['rev-list', '--count', 'main..plan/loop']),
      ).toBe('1');

      const squash = await git(scenario.origin, [
        'log',
        '-1',
        '--format=%B',
        'plan/loop',
      ]);

      expect(squash).toContain(`Task-Id: ${TASK_1}`);
      expect(squash).toContain(`Task-Id: ${fixTask?.id}`);
      expect(
        await git(scenario.origin, ['show', `plan/loop:${GUARD_FILE}`]),
      ).toBe(IMPORTED.trim());

      expect(scenario.captured).toHaveLength(1);
      expect(pr?.args).toContain('--draft');
      expect(
        scenario.ghCalls.map((call) => call.slice(0, 2).join(' ')),
      ).not.toContain('pr ready');
      expect(pr?.body).toContain('## Review focus');
      expect(pr?.body).toContain('### Convention review');
      expect(pr?.body.indexOf('## Review focus')).toBeLessThan(
        pr?.body.indexOf('### Convention review') ?? -1,
      );
      expect(pr?.body).toContain('· name-03 · suggestion ·');
      expect(pr?.body).not.toContain('**Still firing**');
    });

    it('lists a finding the fix task left behind under Still firing', async () => {
      const scenario = await createScenario({ workerFixes: false });
      const { cwd } = scenario;

      expect(await scenario.runLoop()).toMatchObject({ kind: 'complete' });

      const result = await scenario.review();
      const fixTask = fixTaskOf(scenario);

      expect(fixTask?.status).toBe('COMPLETED');
      expect(scenario.reviewerSaw.junkInPass2).toBe(false);
      expect(result).toMatchObject({
        kind: 'loop',
        report: {
          kind: 'reviewed',
          stillFiring: [{ id: 'dup-02' }],
          suggestions: [{ id: 'name-03' }],
        },
      });
      // The fix task changed nothing, so the branch still carries one commit.
      expect(await git(cwd, ['rev-list', '--count', 'origin/main..HEAD'])).toBe(
        '1',
      );

      const finalized = await scenario.finalize(result, [
        TASK_1,
        fixTask?.id ?? '',
      ]);
      const [pr] = scenario.captured;

      expect(finalized).toMatchObject({ prNumber: 7, status: 'finished' });
      expect(
        await git(scenario.origin, ['show', `plan/loop:${GUARD_FILE}`]),
      ).toContain('isRecord = (');
      expect(pr?.args).toContain('--draft');
      expect(
        scenario.ghCalls.map((call) => call.slice(0, 2).join(' ')),
      ).not.toContain('pr ready');
      expect(pr?.body).toContain('### Convention review');
      expect(pr?.body).toContain('**Still firing**');
      expect(pr?.body).toContain('dup-02');
      expect(pr?.body.indexOf('**Still firing**')).toBeGreaterThan(
        pr?.body.indexOf('· name-03 · suggestion ·') ?? Infinity,
      );
    });
  },
);
