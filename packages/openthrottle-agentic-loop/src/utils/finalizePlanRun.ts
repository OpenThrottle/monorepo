import { constants } from 'node:fs';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { toErrorMessage } from '@openthrottle/nodejs-utils';
import type {
  PlanRunCommandResult,
  PlanRunCommandRunner,
  PlanRunOnChunk,
} from '@openthrottle/openthrottle-agentic-utils';
import { getOpenThrottleRoot } from '@openthrottle/openthrottle-agentic-utils';

import type { PlanRunFinalizePort } from '../types/plan-run-finalize-port.ts';
import type { ConventionReviewReport } from '../types/review.ts';
import type { UiVerificationRecord } from '../types/ui-verification.ts';
import type {
  WorkflowFinishedReason,
  WorkflowRunResult,
} from '../types/workflow-run-result.ts';
import type { PlanRunPrPlan, PlanRunPrTask } from './plan-run-pr-body.ts';
import {
  buildPlanRunPrBody,
  buildPlanRunPrFooter,
  locatePlanRunPrBody,
  parseOnelineLog,
  parseTaskIdTrailers,
  replacePlanRunPrBodyRegion,
  resolvePlanRunPrTitle,
  selectFooterTaskIds,
} from './plan-run-pr-body.ts';
import {
  PLAN_RUN_PR_DRAFT_DIR_NAME,
  PLAN_RUN_PR_DRAFT_FILES,
  PLAN_RUN_PR_DRAFT_GITIGNORE_CONTENT,
  PLAN_RUN_PR_DRAFT_GITIGNORE_FILE,
  validatePlanRunPrDraft,
} from './plan-run-pr-draft.ts';
import { sortTasksByPlanListOrder } from './plan-task-list-order.ts';

/** @description Finished reasons that trigger the host-owned push + PR finalize step. */
const FINALIZE_REASONS = [
  'workflow_budget_exhausted',
  'workflow_complete',
  'workflow_complete_handoff_owed',
  'workflow_max_iterations',
  'workflow_tasks_blocked',
  'workflow_tasks_exhausted',
] as const;

type FinalizePriorReason = (typeof FINALIZE_REASONS)[number];

/**
 * @description Finalize reasons whose plan did NOT finish. Their work is pushed and the PR opened,
 * but the PR stays a draft (never `gh pr ready`): it is not reviewable until a human unblocks the
 * plan (or re-runs it past the iteration/budget limit) and a later run completes it.
 */
const DRAFT_ONLY_REASONS: ReadonlySet<FinalizePriorReason> = new Set([
  'workflow_budget_exhausted',
  'workflow_max_iterations',
  'workflow_tasks_blocked',
]);

/**
 * @description The `markReady` value derived from the prior run reason: `true`
 * unless the plan did not finish (blocked, budget or iteration limit).
 * @public
 */
export const shouldMarkPlanRunReady = (
  priorReason: FinalizePlanRunParams['priorReason'],
): boolean => {
  return !DRAFT_ONLY_REASONS.has(priorReason);
};

const isFinalizePriorReason = (
  reason: string,
): reason is FinalizePriorReason => {
  return FINALIZE_REASONS.some((candidate) => candidate === reason);
};

export interface FinalizePlanRunParams {
  readonly baseBranch: string;
  readonly cwd: string;
  /**
   * @description Where the agent wrote its PR draft (`OT_PR_DRAFT_DIR`). `undefined` resolves the
   * skill default, `<worktree root>/.ot-pr-draft`.
   */
  readonly draftDir: string | undefined;
  /**
   * @description Whether to run `gh pr ready` after the push. A run with a prior reason passes
   * {@link shouldMarkPlanRunReady} of it; the OT
   * Loop path always passes `false` so its PR stays a draft.
   */
  readonly markReady: boolean;
  readonly onChunk: PlanRunOnChunk | undefined;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
  readonly priorReason: FinalizePriorReason;
  /**
   * @description The convention review's report for the PR body; `undefined` adds no block.
   */
  readonly review: ConventionReviewReport | undefined;
  readonly runCommand: PlanRunCommandRunner;
  readonly uiVerifications: readonly UiVerificationRecord[];
}

const finished = (params: {
  readonly headSha: string | undefined;
  readonly prNumber: number | undefined;
  readonly reason: Exclude<WorkflowFinishedReason, 'workflow_usage_limited'>;
}): WorkflowRunResult => {
  const base = {
    exitCode: 0 as const,
    reason: params.reason,
    status: 'finished' as const,
  };

  if (params.headSha !== undefined && params.prNumber !== undefined) {
    return {
      ...base,
      headSha: params.headSha,
      prNumber: params.prNumber,
    };
  }

  if (params.headSha !== undefined) {
    return { ...base, headSha: params.headSha };
  }

  if (params.prNumber !== undefined) {
    return { ...base, prNumber: params.prNumber };
  }

  return base;
};

const runGit = async (
  runCommand: PlanRunCommandRunner,
  cwd: string,
  args: readonly string[],
) => {
  return runCommand({ args, command: 'git', cwd });
};

const runGh = async (
  runCommand: PlanRunCommandRunner,
  cwd: string,
  args: readonly string[],
) => {
  return runCommand({ args, command: 'gh', cwd });
};

/**
 * @description Best-effort plan_output diagnostic naming the owed finalize step. Never throws.
 */
const appendHandoffDiagnostic = async (params: {
  readonly cwd: string;
  readonly detail: string;
  readonly onChunk: PlanRunOnChunk | undefined;
  readonly owedStep: string;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
}): Promise<void> => {
  const { cwd, detail, port, onChunk, owedStep, planId } = params;
  const content = `[plan-run] finalize handoff owed: step=${owedStep} cwd=${cwd} — ${detail}\n`;

  try {
    await port.appendOutput({ content, planId });
  } catch {
    // Plan output is best-effort; fall through to onChunk.
  }

  if (onChunk) {
    try {
      await onChunk({ data: content, stream: 'stderr' });
    } catch {
      // Diagnostics must never mask the handoff outcome.
    }
  }
};

/**
 * @description Records the owed finalize step (plan_output + `onChunk` diagnostic line) and returns
 * the `workflow_complete_handoff_owed` result. Shared with the OT Loop finalize so a failed step
 * there surfaces exactly like a failed push or PR here.
 * @public
 */
export const finalizeHandoffOwed = async (params: {
  readonly cwd: string;
  readonly detail: string;
  readonly onChunk: PlanRunOnChunk | undefined;
  readonly owedStep: string;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
}): Promise<WorkflowRunResult> => {
  await appendHandoffDiagnostic(params);

  return finished({
    headSha: undefined,
    prNumber: undefined,
    reason: 'workflow_complete_handoff_owed',
  });
};

const parsePositiveInt = (raw: string): number | undefined => {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return undefined;
  }
  const value = Number.parseInt(trimmed, 10);
  return Number.isInteger(value) && value > 0 ? value : undefined;
};

/**
 * @description Looks up an existing open PR for `branch` via `gh pr list --head`.
 */
const findExistingPrNumber = async (params: {
  readonly branch: string;
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<number | undefined> => {
  const { branch, cwd, runCommand } = params;
  const listed = await runGh(runCommand, cwd, [
    'pr',
    'list',
    '--head',
    branch,
    '--json',
    'number',
    '--limit',
    '1',
  ]);

  if (listed.exitCode !== 0) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(listed.stdout);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return undefined;
    }
    const first: unknown = parsed[0];
    if (
      first !== null &&
      typeof first === 'object' &&
      'number' in first &&
      typeof first.number === 'number' &&
      Number.isInteger(first.number) &&
      first.number > 0
    ) {
      return first.number;
    }
  } catch {
    return undefined;
  }

  return undefined;
};

/**
 * @description The ref the branch is compared against. Fetches `origin/<base>` first because a
 * stale local base widens `<base>..HEAD` with commits that already landed. Falls back to the local
 * base when the remote ref can't be resolved (offline host, no `origin`).
 */
const resolveBaseRef = async (params: {
  readonly baseBranch: string;
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<string> => {
  const { baseBranch, cwd, runCommand } = params;
  // Best-effort: a failed fetch still leaves whatever origin/<base> the host already has.
  await runGit(runCommand, cwd, ['fetch', 'origin', baseBranch]);
  const remote = await runGit(runCommand, cwd, [
    'rev-parse',
    '--verify',
    '--quiet',
    `refs/remotes/origin/${baseBranch}`,
  ]);

  return remote.exitCode === 0 && remote.stdout.trim() !== ''
    ? `origin/${baseBranch}`
    : baseBranch;
};

const toOptionalText = (
  value: string | null | undefined,
): string | undefined => {
  return value === null || value === undefined || value.trim() === ''
    ? undefined
    : value;
};

/**
 * @description Plan and task rows for the PR body. Best-effort: an unreachable OT yields
 * `undefined`, and the body falls back to git alone rather than failing finalize.
 */
const loadPlanAndTasks = async (params: {
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
}): Promise<{
  readonly plan: PlanRunPrPlan | undefined;
  readonly tasks: readonly PlanRunPrTask[] | undefined;
}> => {
  const { planId, port } = params;
  const [planResult, tasksResult] = await Promise.allSettled([
    port.readPlan(planId),
    port.readTasks(planId),
  ]);

  let plan: PlanRunPrPlan | undefined;
  const planRow =
    planResult.status === 'fulfilled' ? planResult.value : undefined;
  if (planRow !== undefined && planRow !== null) {
    plan = {
      description: toOptionalText(planRow.description),
      summary: toOptionalText(planRow.summary),
      title: planRow.title,
    };
  }

  let tasks: readonly PlanRunPrTask[] | undefined;
  if (tasksResult.status === 'fulfilled' && Array.isArray(tasksResult.value)) {
    tasks = sortTasksByPlanListOrder(tasksResult.value).map((task) => ({
      id: task.id,
      status: task.status,
      summary: toOptionalText(task.summary),
      title: task.title,
    }));
  }

  return { plan, tasks };
};

const readOptionalFile = async (path: string): Promise<string | undefined> => {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return undefined;
  }
};

/**
 * @description Where a github-pull-request skill file can live, most specific first: the target
 * repo's `.agents/skills/` (the `sync.sh` fan-out in the OpenThrottle repo, foreign-skill
 * injection elsewhere), then the OpenThrottle install's authored `skills/`. Injection is opt-in, so
 * a foreign repo without it has only the second.
 */
const githubPullRequestSkillCandidates = (
  cwd: string,
  relativePath: readonly string[],
): readonly string[] => {
  const inRepo = join(
    cwd,
    '.agents',
    'skills',
    'github-pull-request',
    ...relativePath,
  );
  const otRoot = getOpenThrottleRoot(process.env);
  if (otRoot === undefined) {
    return [inRepo];
  }

  return [
    inRepo,
    join(otRoot, 'skills', 'github-pull-request', ...relativePath),
  ];
};

const isReadable = async (path: string): Promise<boolean> => {
  try {
    await access(path, constants.R_OK);
    return true;
  } catch {
    return false;
  }
};

/**
 * @description The repository's own `.github/pull_request_template.md`, else the
 * github-pull-request skill's bundled template (see {@link githubPullRequestSkillCandidates}),
 * else an empty template — {@link buildPlanRunPrBody} adds the Summary and Testing sections itself
 * when a template has none.
 */
const readPrTemplate = async (cwd: string): Promise<string> => {
  const [repoTemplate, ...bundledTemplates] = await Promise.all([
    readOptionalFile(join(cwd, '.github', 'pull_request_template.md')),
    ...githubPullRequestSkillCandidates(cwd, [
      'templates',
      'pull_request_template.md',
    ]).map((path) => {
      return readOptionalFile(path);
    }),
  ]);

  return (
    repoTemplate ??
    bundledTemplates.find((template) => {
      return template !== undefined;
    }) ??
    ''
  );
};

/**
 * @description Deterministic host-written PR title and body: only the branch's own commits
 * (`<baseRef>..HEAD`), plan and task data from OT, and a `Plan-Id:` plus every delivered
 * `Task-Id:` footer. Never adds agent attribution. Also returns the bare footer block, which
 * replaces the trailer of an agent-written draft.
 */
const buildFallbackPr = async (params: {
  readonly baseRef: string;
  readonly cwd: string;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
  readonly review: ConventionReviewReport | undefined;
  readonly runCommand: PlanRunCommandRunner;
  readonly uiVerifications: readonly UiVerificationRecord[];
}): Promise<{
  readonly body: string;
  readonly footer: string;
  readonly title: string;
}> => {
  const { baseRef, cwd, port, planId, runCommand } = params;
  const range = `${baseRef}..HEAD`;

  const [template, log, rangeBodies, baseTrailers, ot] = await Promise.all([
    readPrTemplate(cwd),
    runGit(runCommand, cwd, ['log', '--oneline', '--no-decorate', range]),
    runGit(runCommand, cwd, ['log', '--format=%b', range]),
    runGit(runCommand, cwd, [
      'log',
      baseRef,
      '--grep=^Task-Id:',
      '--format=%b',
    ]),
    loadPlanAndTasks({ planId, port }),
  ]);

  const commits = log.exitCode === 0 ? parseOnelineLog(log.stdout) : [];
  const footerTaskIds = selectFooterTaskIds({
    rangeTaskIds:
      rangeBodies.exitCode === 0 ? parseTaskIdTrailers(rangeBodies.stdout) : [],
    taskIdsOnBase: new Set(
      baseTrailers.exitCode === 0
        ? parseTaskIdTrailers(baseTrailers.stdout)
        : [],
    ),
    tasks: ot.tasks,
  });

  return {
    body: buildPlanRunPrBody({
      commits,
      footerTaskIds,
      plan: ot.plan,
      planId,
      review: params.review,
      tasks: ot.tasks ?? [],
      template,
      uiVerifications: params.uiVerifications,
    }),
    footer: buildPlanRunPrFooter({ footerTaskIds, planId }),
    title: resolvePlanRunPrTitle({ commits, plan: ot.plan, planId }),
  };
};

/**
 * @description Best-effort plan_output + onChunk note from the finalize step. Never throws.
 */
const appendFinalizeNote = async (params: {
  readonly content: string;
  readonly onChunk: PlanRunOnChunk | undefined;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
}): Promise<void> => {
  const { content, port, onChunk, planId } = params;

  try {
    await port.appendOutput({ content, planId });
  } catch {
    // best-effort
  }

  if (onChunk) {
    try {
      await onChunk({ data: content, stream: 'stderr' });
    } catch {
      // ignore
    }
  }
};

/**
 * @description The draft directory the agent writes to: `<worktree root>/.ot-pr-draft`, the
 * github-pull-request skill's own default. It lives in the working tree because that is the one
 * place every agent backend may write — `.git/` and OS temp dirs fall outside some CLIs' write
 * policy or sandbox. `undefined` when `cwd` isn't a git checkout.
 * @public
 */
export const resolvePlanRunPrDraftDir = async (params: {
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<string | undefined> => {
  const { cwd, runCommand } = params;

  try {
    const topLevel = await runGit(runCommand, cwd, [
      'rev-parse',
      '--show-toplevel',
    ]);
    const trimmed = topLevel.exitCode === 0 ? topLevel.stdout.trim() : '';

    return trimmed === ''
      ? undefined
      : join(trimmed, PLAN_RUN_PR_DRAFT_DIR_NAME);
  } catch {
    return undefined;
  }
};

/**
 * @description Run-start step: resolves the draft directory, creates it with a `.gitignore` of `*`
 * so it stays untracked in any repo (a `git add -A` can't commit the draft), and deletes a draft
 * left by an earlier run, so finalize can never publish text that predates this run's commits.
 * The `.gitignore` is kept. Never throws.
 * @public
 */
export const preparePlanRunPrDraftDir = async (params: {
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<string | undefined> => {
  const draftDir = await resolvePlanRunPrDraftDir(params);

  if (draftDir === undefined) {
    return undefined;
  }

  try {
    await mkdir(draftDir, { recursive: true });
    await writeFile(
      join(draftDir, PLAN_RUN_PR_DRAFT_GITIGNORE_FILE),
      PLAN_RUN_PR_DRAFT_GITIGNORE_CONTENT,
      'utf8',
    );
  } catch {
    // The agent can still create the dir itself; finalize falls back when no draft appears.
  }

  await Promise.all(
    Object.values(PLAN_RUN_PR_DRAFT_FILES).map(async (name) => {
      try {
        await rm(join(draftDir, name), { force: true });
      } catch {
        // A stale draft that can't be removed is still caught by finalize's validation.
      }
    }),
  );

  return draftDir;
};

/**
 * @description The title and body to publish: the agent's draft when it exists and validates
 * (with the host footer and markers applied), otherwise the deterministic fallback. Logs which
 * source was used and why to plan_output.
 */
const resolvePrContent = async (params: {
  readonly baseRef: string;
  readonly cwd: string;
  readonly draftDir: string | undefined;
  readonly onChunk: PlanRunOnChunk | undefined;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
  readonly review: ConventionReviewReport | undefined;
  readonly runCommand: PlanRunCommandRunner;
  readonly uiVerifications: readonly UiVerificationRecord[];
}): Promise<{ readonly body: string; readonly title: string }> => {
  const { draftDir, port, onChunk, planId } = params;
  const draftDirPath = draftDir ?? (await resolvePlanRunPrDraftDir(params));
  const readDraftFile = async (name: string): Promise<string | undefined> => {
    if (draftDirPath === undefined) {
      return undefined;
    }

    return readOptionalFile(join(draftDirPath, name));
  };
  const [fallback, draftTitle, draftBody] = await Promise.all([
    buildFallbackPr(params),
    readDraftFile(PLAN_RUN_PR_DRAFT_FILES.title),
    readDraftFile(PLAN_RUN_PR_DRAFT_FILES.body),
  ]);

  let validation: ReturnType<typeof validatePlanRunPrDraft> | undefined;
  if (draftTitle !== undefined && draftBody !== undefined) {
    validation = validatePlanRunPrDraft({
      body: draftBody,
      footer: fallback.footer,
      review: params.review,
      title: draftTitle,
      uiVerifications: params.uiVerifications,
    });
  }

  let reason: string | undefined;
  if (validation === undefined) {
    reason = `no agent draft in ${draftDirPath ?? '(not a git checkout)'}`;
  } else if (!validation.ok) {
    reason = `agent draft rejected: ${validation.reason}`;
  }

  const draftSource = `[plan-run] finalize: PR body source=agent-draft (${draftDirPath ?? ''})\n`;
  const fallbackSource = `[plan-run] finalize: PR body source=fallback — ${reason}\n`;
  await appendFinalizeNote({
    content: reason === undefined ? draftSource : fallbackSource,
    onChunk,
    planId,
    port,
  });

  if (validation?.ok === true) {
    return { body: validation.body, title: validation.title };
  }

  return { body: fallback.body, title: fallback.title };
};

interface PrStepFailure {
  readonly detail: string;
  readonly ok: false;
  readonly owedStep: string;
}

const commandDetail = (
  result: PlanRunCommandResult,
  fallback: string,
): string => {
  return result.stderr.trim() || result.stdout.trim() || fallback;
};

/**
 * @description The github-pull-request skill's attribution guard: the first readable
 * {@link githubPullRequestSkillCandidates} copy. With none readable it returns the in-repo path
 * anyway, so `bash` fails on it and the caller records the owed step rather than skipping the
 * guard.
 */
const attributionGuardPath = async (cwd: string): Promise<string> => {
  const candidates = githubPullRequestSkillCandidates(cwd, [
    'scripts',
    'check-attribution.sh',
  ]);
  const readable = await Promise.all(
    candidates.map((path) => {
      return isReadable(path);
    }),
  );
  const found = candidates.find((_path, index) => {
    return readable[index] === true;
  });

  return found ?? candidates[0] ?? '';
};

/**
 * @description Writes the title and body to a temp dir and runs the attribution guard on them.
 */
const writeAndGuardPrFiles = async (params: {
  readonly body: string;
  readonly cwd: string;
  readonly runCommand: PlanRunCommandRunner;
  readonly title: string;
}): Promise<
  | { readonly bodyPath: string; readonly ok: true; readonly titlePath: string }
  | PrStepFailure
> => {
  const { body, cwd, runCommand, title } = params;

  let tempDir: string;
  try {
    tempDir = await mkdtemp(join(tmpdir(), 'plan-run-finalize-pr-'));
  } catch (error) {
    return {
      detail: toErrorMessage(error),
      ok: false,
      owedStep: 'pr-temp-dir',
    };
  }

  const titlePath = join(tempDir, 'title.txt');
  const bodyPath = join(tempDir, 'body.md');

  try {
    await writeFile(titlePath, title, 'utf8');
    await writeFile(bodyPath, body, 'utf8');
  } catch (error) {
    return {
      detail: toErrorMessage(error),
      ok: false,
      owedStep: 'pr-write-draft',
    };
  }

  const attribution = await runCommand({
    args: [
      await attributionGuardPath(cwd),
      '--title-file',
      titlePath,
      '--body-file',
      bodyPath,
    ],
    command: 'bash',
    cwd,
  });

  if (attribution.exitCode !== 0) {
    return {
      detail: commandDetail(attribution, 'attribution check failed'),
      ok: false,
      owedStep: 'pr-attribution',
    };
  }

  return { bodyPath, ok: true, titlePath };
};

/**
 * @description Reads an existing PR's body. `undefined` when it can't be read, which the caller
 * treats as "not ours to touch".
 */
const readPrBody = async (params: {
  readonly cwd: string;
  readonly prNumber: number;
  readonly runCommand: PlanRunCommandRunner;
}): Promise<string | undefined> => {
  const { cwd, prNumber, runCommand } = params;
  const viewed = await runGh(runCommand, cwd, [
    'pr',
    'view',
    String(prNumber),
    '--json',
    'body',
    '--jq',
    '.body',
  ]);

  // `--jq` prints the string plus one newline of its own; drop it so the body round-trips byte for
  // byte and a refresh never grows the text it preserves outside the markers.
  return viewed.exitCode === 0 ? viewed.stdout.replace(/\n$/, '') : undefined;
};

/**
 * @description Refreshes an existing PR's title and body when the current body is empty or holds
 * one untouched host-marked block; leaves an `edited` body alone. Only the marked region is
 * replaced: text above or below it (a human's prose, any bot's footer) is published back byte for
 * byte. Uses `gh pr edit`, falling back to the REST API (per the github-pull-request skill) when
 * `gh pr edit` fails.
 */
const refreshExistingPr = async (params: {
  readonly baseRef: string;
  readonly cwd: string;
  readonly draftDir: string | undefined;
  readonly onChunk: PlanRunOnChunk | undefined;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
  readonly prNumber: number;
  readonly review: ConventionReviewReport | undefined;
  readonly runCommand: PlanRunCommandRunner;
  readonly uiVerifications: readonly UiVerificationRecord[];
}): Promise<{ readonly ok: true } | PrStepFailure> => {
  const { cwd, port, onChunk, planId, prNumber, runCommand } = params;
  const current = await readPrBody({ cwd, prNumber, runCommand });
  const leftUnchanged = async (
    reason: string,
  ): Promise<{ readonly ok: true }> => {
    await appendFinalizeNote({
      content: `[plan-run] finalize: PR #${prNumber} body ${reason}; left it unchanged\n`,
      onChunk,
      planId,
      port,
    });

    return { ok: true };
  };

  if (current === undefined) {
    return leftUnchanged('could not be read');
  }

  const region = locatePlanRunPrBody(current);

  if (region.owner === 'edited') {
    return leftUnchanged(
      'was edited inside the host markers, or has no single well-formed marked block',
    );
  }

  const { body, title } = await resolvePrContent(params);
  // Guard only the host-written text: what sits outside the markers isn't ours, and a bot footer
  // that trips the attribution patterns must not block the refresh.
  const guarded = await writeAndGuardPrFiles({ body, cwd, runCommand, title });

  if (!guarded.ok) {
    return guarded;
  }

  try {
    await writeFile(
      guarded.bodyPath,
      replacePlanRunPrBodyRegion({ region, replacement: body }),
      'utf8',
    );
  } catch (error) {
    return {
      detail: toErrorMessage(error),
      ok: false,
      owedStep: 'pr-write-draft',
    };
  }

  const edited = await runGh(runCommand, cwd, [
    'pr',
    'edit',
    String(prNumber),
    '--title',
    title,
    '--body-file',
    guarded.bodyPath,
  ]);

  if (edited.exitCode === 0) {
    return { ok: true };
  }

  const patched = await runGh(runCommand, cwd, [
    'api',
    '--method',
    'PATCH',
    `repos/{owner}/{repo}/pulls/${prNumber}`,
    '-f',
    `title=${title}`,
    '-F',
    `body=@${guarded.bodyPath}`,
  ]);

  if (patched.exitCode === 0) {
    return { ok: true };
  }

  return {
    detail: `${commandDetail(edited, 'gh pr edit failed')}; REST fallback: ${commandDetail(patched, 'gh api PATCH failed')}`,
    ok: false,
    owedStep: 'pr-edit',
  };
};

/**
 * @description Creates a draft PR after the local attribution guard passes, then marks it ready
 * unless `markReady` is false (an unfinished plan's PR stays a draft).
 */
const createAndReadyPr = async (params: {
  readonly baseRef: string;
  readonly cwd: string;
  readonly draftDir: string | undefined;
  readonly markReady: boolean;
  readonly onChunk: PlanRunOnChunk | undefined;
  readonly planId: string;
  readonly port: PlanRunFinalizePort;
  readonly review: ConventionReviewReport | undefined;
  readonly runCommand: PlanRunCommandRunner;
  readonly uiVerifications: readonly UiVerificationRecord[];
}): Promise<
  { readonly ok: true; readonly prNumber: number } | PrStepFailure
> => {
  const { cwd, markReady, runCommand } = params;
  const { body, title } = await resolvePrContent(params);
  const guarded = await writeAndGuardPrFiles({ body, cwd, runCommand, title });

  if (!guarded.ok) {
    return guarded;
  }

  const created = await runGh(runCommand, cwd, [
    'pr',
    'create',
    '--draft',
    '--title',
    title,
    '--body-file',
    guarded.bodyPath,
  ]);

  if (created.exitCode !== 0) {
    return {
      detail:
        created.stderr.trim() || created.stdout.trim() || 'gh pr create failed',
      ok: false,
      owedStep: 'pr-create',
    };
  }

  // `gh pr create` prints the URL; resolve the number from the current branch.
  const viewed = await runGh(runCommand, cwd, [
    'pr',
    'view',
    '--json',
    'number',
    '--jq',
    '.number',
  ]);
  const prNumber =
    viewed.exitCode === 0 ? parsePositiveInt(viewed.stdout) : undefined;

  if (prNumber === undefined) {
    return {
      detail:
        viewed.stderr.trim() ||
        viewed.stdout.trim() ||
        'could not resolve new PR number',
      ok: false,
      owedStep: 'pr-create',
    };
  }

  if (!markReady) {
    return { ok: true, prNumber };
  }

  const ready = await runGh(runCommand, cwd, ['pr', 'ready', String(prNumber)]);

  if (ready.exitCode !== 0) {
    return {
      detail:
        ready.stderr.trim() || ready.stdout.trim() || 'gh pr ready failed',
      ok: false,
      owedStep: 'pr-ready',
    };
  }

  return { ok: true, prNumber };
};

/**
 * @description Host-owned plan-end finalize: push the worktree branch (through Husky, never
 * `--no-verify`), find or create a PR, mark it ready, and return settle artifacts (`headSha` +
 * `prNumber`). Runs only after {@link FinalizePriorReason}. Failures never FAIL the run — they
 * return `workflow_complete_handoff_owed` and write a plan_output chunk naming the owed step.
 *
 * Credentials are the worker host's existing `git` / `gh` auth. A non-host (docker) worker
 * without those credentials fails into handoff-owed the same way a push denial does — the agent
 * container is not asked to push; only the host finalize step is.
 *
 * @public
 */
export const finalizePlanRun = async (
  params: FinalizePlanRunParams,
): Promise<WorkflowRunResult> => {
  const {
    baseBranch,
    cwd,
    draftDir,
    markReady,
    onChunk,
    planId,
    port,
    priorReason,
    review,
    runCommand,
    uiVerifications,
  } = params;
  const isHandoffRetry = priorReason === 'workflow_complete_handoff_owed';
  const settledReason = isHandoffRetry ? 'workflow_complete' : priorReason;

  const branchResult = await runGit(runCommand, cwd, [
    'rev-parse',
    '--abbrev-ref',
    'HEAD',
  ]);
  const branch = branchResult.exitCode === 0 ? branchResult.stdout.trim() : '';

  if (branch === '' || branch === 'HEAD') {
    return finalizeHandoffOwed({
      cwd,
      detail: branchResult.stderr.trim() || 'could not resolve current branch',
      onChunk,
      owedStep: 'resolve-branch',
      planId,
      port,
    });
  }

  const baseRef = await resolveBaseRef({ baseBranch, cwd, runCommand });
  const ahead = await runGit(runCommand, cwd, [
    'rev-list',
    '--count',
    `${baseRef}..HEAD`,
  ]);

  if (ahead.exitCode !== 0) {
    return finalizeHandoffOwed({
      cwd,
      detail: ahead.stderr.trim() || `could not compare to ${baseBranch}`,
      onChunk,
      owedStep: 'commits-ahead',
      planId,
      port,
    });
  }

  const aheadCount = Number.parseInt(ahead.stdout.trim(), 10);

  if (!Number.isFinite(aheadCount) || aheadCount <= 0) {
    const skipMessage = `[plan-run] finalize: no commits ahead of ${baseBranch} on ${branch}; skipping push and PR\n`;
    try {
      await port.appendOutput({ content: skipMessage, planId });
    } catch {
      // best-effort
    }
    if (onChunk) {
      try {
        await onChunk({ data: skipMessage, stream: 'stderr' });
      } catch {
        // ignore
      }
    }

    return finished({
      headSha: undefined,
      prNumber: undefined,
      reason: priorReason,
    });
  }

  // A repo with no pre-push hook has nothing else between an attribution line in a commit and
  // the remote, so check every commit the push would add before pushing it.
  const commitAttribution = await runCommand({
    args: [await attributionGuardPath(cwd), '--commits', 'HEAD'],
    command: 'bash',
    cwd,
  });

  if (commitAttribution.exitCode !== 0) {
    return finalizeHandoffOwed({
      cwd,
      detail: commandDetail(
        commitAttribution,
        'commit attribution check failed',
      ),
      onChunk,
      owedStep: 'commit-attribution',
      planId,
      port,
    });
  }

  const pushed = await runGit(runCommand, cwd, [
    'push',
    '-u',
    'origin',
    branch,
  ]);

  if (pushed.exitCode !== 0) {
    return finalizeHandoffOwed({
      cwd,
      detail: pushed.stderr.trim() || pushed.stdout.trim() || 'git push failed',
      onChunk,
      owedStep: 'git-push',
      planId,
      port,
    });
  }

  const head = await runGit(runCommand, cwd, ['rev-parse', 'HEAD']);
  const headOut = head.stdout.trim();
  const hasHead = head.exitCode === 0 && headOut !== '';
  const headSha = hasHead ? headOut : undefined;

  if (headSha === undefined) {
    return finalizeHandoffOwed({
      cwd,
      detail: head.stderr.trim() || 'could not resolve HEAD sha after push',
      onChunk,
      owedStep: 'head-sha',
      planId,
      port,
    });
  }

  const existingPr = await findExistingPrNumber({
    branch,
    cwd,
    runCommand,
  });

  if (existingPr !== undefined) {
    const refreshed = await refreshExistingPr({
      baseRef,
      cwd,
      draftDir,
      onChunk,
      planId,
      port,
      prNumber: existingPr,
      review,
      runCommand,
      uiVerifications,
    });

    if (!refreshed.ok) {
      return finalizeHandoffOwed({
        cwd,
        detail: refreshed.detail,
        onChunk,
        owedStep: refreshed.owedStep,
        planId,
        port,
      });
    }

    if (!markReady) {
      return finished({
        headSha,
        prNumber: existingPr,
        reason: settledReason,
      });
    }

    const ready = await runGh(runCommand, cwd, [
      'pr',
      'ready',
      String(existingPr),
    ]);

    // Already-ready PRs make `gh pr ready` exit non-zero; treat that as success when the PR exists.
    if (
      ready.exitCode !== 0 &&
      !/already ready|not a draft/i.test(`${ready.stderr}\n${ready.stdout}`)
    ) {
      return finalizeHandoffOwed({
        cwd,
        detail:
          ready.stderr.trim() || ready.stdout.trim() || 'gh pr ready failed',
        onChunk,
        owedStep: 'pr-ready',
        planId,
        port,
      });
    }

    return finished({
      headSha,
      prNumber: existingPr,
      reason: settledReason,
    });
  }

  const created = await createAndReadyPr({
    baseRef,
    cwd,
    draftDir,
    markReady,
    onChunk,
    planId,
    port,
    review,
    runCommand,
    uiVerifications,
  });

  if (!created.ok) {
    return finalizeHandoffOwed({
      cwd,
      detail: created.detail,
      onChunk,
      owedStep: created.owedStep,
      planId,
      port,
    });
  }

  return finished({
    headSha,
    prNumber: created.prNumber,
    reason: settledReason,
  });
};

/**
 * @description Whether a finished reason should run the host push/PR finalize step.
 * @public
 */
export const shouldFinalizePlanRun = (
  reason: string,
): reason is FinalizePriorReason => {
  return isFinalizePriorReason(reason);
};
