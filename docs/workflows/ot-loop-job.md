# OT Loop job — contract, worker result file, ownership split

OT plan `8a529290` · status: **design, accepted for implementation** · supersedes `f9c8e688`.

The OT Loop job runs a plan with the per-task discipline of [`skills/ot-loop/SKILL.md`](../../skills/ot-loop/SKILL.md)
headlessly. **The BullMQ job is the ot-loop parent; the agent CLI is the step-2 worker.**
Everything the skill keeps in the parent turn becomes deterministic job code. The worker gets a
standalone prompt built from the task row and reports back through a result file.

> **Lockstep.** [`skills/ot-loop/SKILL.md` § The loop](../../skills/ot-loop/SKILL.md#the-loop-one-task-at-a-time)
> is the canonical statement of the per-task discipline. It is restated deliberately in one other
> place: this job, which is the **restatement in code**. A change to § The loop must land here in
> the same PR. The package entry point carries a comment saying the same.

It is the only plan runner: every job on the `Plans` queue runs it.

---

## 1. Run kind and job identity

| Concern                   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Queue                     | `Plans` (`PLANS_QUEUE_NAME`), unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| BullMQ job name           | Every job enqueues under `RUN_PLAN_ORCHESTRATOR_JOB_NAME` (`'Plan Run'`). Cancel (`cancelPlanRunJobsForPlan` → `isPlanRunBullJobName`, an allowlist in `queues/plans/plans.utils.ts`), usage-limit resume and the scheduled-run reproject all match or enqueue that one name (`plan-enqueue.service.ts` `enqueuePlanRun`). A second name would have to be threaded through every one of them, and a missed one means a cancelled job that still runs.                                                                                                        |
| Job payload               | `RunPlanOrchestratorJobData` carries the run tuning, including an `otLoop?: OtLoopRunTuning` block. Every path that rebuilds job data from a snapshot (`orchestratorJobInputFromSnapshot`, used by scheduled reproject and resume) must carry that block, or a re-enqueued run silently loses its validation commands; each gets a round-trip test.                                                                                                                                                                                                          |
| `runKind` on the payload  | Stays `'orchestrator'`. `runKind` has only ever meant _in-process vs spawned child_, and the OT Loop job is in-process. `PlansProcessor.processOrchestrator()` runs the job directly.                                                                                                                                                                                                                                                                                                                                                                        |
| Workspace setup           | `PlanRunWorkspaceService` (`services/plan-run-workspace/`) owns the setup before the loop — worktree provisioning + `onWorktreeProvisioned`, checkout registration and the snapshot workspace rewrite — so the job code stays pure. The OT Loop worker skips the MCP preflight; in a foreign repo whose base checkout is opted in, OpenThrottle skills are injected into the plan-run worktree (docs/monorepo/foreign-workspace-skill-injection.md § 3). `processOrchestrator()` logs `workflowKind: 'ot-loop'` and hands the result to the settle branches. |
| `plan_runs.run_kind`      | Stays `'orchestrator'` (the CHECK in migration 038 allows `spawn`/`orchestrator`). **No migration.**                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Where the run is recorded | `plan_runs.run_config_snapshot` holds the resolved `run` block (`driver`, `model`, `effort`, `debug`, `iterationTimeoutSeconds`, `worktreeName` plus the validation fields), written at enqueue by the snapshot builder (`enqueue-plan-run-config-snapshot.utils.ts`); the driver also has its own `plan_runs.driver` column.                                                                                                                                                                                                                                |
| Plan config               | `runConfigJson` holds one `run` block (`driver`, `model`, `effort`, `debugCli`, `iterationTimeoutSeconds`, `worktreeName`, `worktreeCleanup`, and optionally `setupCommands`, `validationCommands`, `finalValidationCommands`, `maxRetries`). The storage and snapshot Zod schemas in `packages/openthrottle-plan-config` are `.strict()`, so a stored key outside that shape is rejected.                                                                                                                                                                   |
| Outcome type              | The job returns the existing `WorkflowRunResult` from `@openthrottle/openthrottle-agentic-loop` (`finished` with optional `headSha`/`prNumber`, `workflow_usage_limited`, or `failed`). That reuses **every** settle branch in `processOrchestrator` (FAILED, CANCELLED, USAGE_LIMITED + resume, COMPLETED with ledger artifacts, afterAll hooks, worktree cleanup) without duplicating one.                                                                                                                                                                 |

`OtLoopRunTuning` (v1):

```ts
interface OtLoopRunTuning {
  /** Shell commands run in order after each worker attempt. Overrides repo config. */
  readonly validationCommands: readonly string[] | undefined;
  /** Worker re-invocations after a red validation. Default 2, clamped 0..5. */
  readonly maxRetries: number | undefined;
  /** Run once per run, before the first task (e.g. codegen in a fresh worktree). Overrides repo config. */
  readonly setupCommands: readonly string[] | undefined;
  /** Whole-plan validation before finalize. Overrides repo config. */
  readonly finalValidationCommands: readonly string[] | undefined;
}
```

**Task-centric runs** (`mode: 'task'`, `taskId`) are supported: selection is restricted to that one
task, the loop ends after it, and finalize runs as for a plan.

**Package.** The pure loop lives in a new package, `@openthrottle/openthrottle-agentic-loop`
(`packages/openthrottle-agentic-loop`), scaffolded by `@tools/generators` and source-first
(`exports` → `src`). The NestJS wiring lives in `applications/openthrottle-server/src/queues/ot-loop/`
(`OtLoopOrchestratorService`).

---

## 2. Ownership — job code vs worker

Every row of the skill's [What delegates, and what never does](../../skills/ot-loop/SKILL.md#what-delegates-and-what-never-does)
table, mapped:

| Skill row (stays in the parent)     | Owner here          | Where                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task selection and ordering         | **Job**             | Loop package: lowest-`sortOrder` `IN_PROGRESS`, else lowest `PENDING`/`QUEUED`; ties by `createdAt`. Re-read from OT at every boundary, never cached.                                                                                                                                                                                                                                                       |
| The status flips (steps 1 and 5)    | **Job**             | `updateTask` via GraphQL. Step 1 asserts no other task is `IN_PROGRESS` first; if one is, it is resumed instead. That task may have been left by a crashed predecessor, a human, an earlier run or an interactive loop, so the job logs what it found (latest work session's model and age) before resuming it.                                                                                             |
| Session open / `begin_task_session` | **Job**             | Each task gets its **own** work-session row: `startWorkSession({ model })` → `attachWorkSessionSubject({ planId, taskId })`, and at the next boundary `endWorkSession` on **that task session only**. The processor's run session (`openPlanRunSession`, closed in its `finally`, carried as `X-OT-Session-Id`) is never ended by the job. `model` is the routed model actually passed to the driver (§ 8). |
| Validation (step 3)                 | **Job**             | § 6. Sequential, never skipped. The worker _may_ run checks for its own feedback (§ 3); only the job's run decides the task.                                                                                                                                                                                                                                                                                |
| The commit (step 4)                 | **Job**             | Commit with the result file's `commitMessage` (commitlint-checked) plus `Plan-Id:`/`Task-Id:` footers; no commit when nothing tracked changed. Husky hooks run.                                                                                                                                                                                                                                             |
| `append_plan_output` narration      | **Job**             | Per-task start/finish lines, validation summaries and the streamed worker + validation output, all tagged with `taskId`.                                                                                                                                                                                                                                                                                    |
| The cancel poll and inbox claim     | **Job**             | § 9.                                                                                                                                                                                                                                                                                                                                                                                                        |
| Settling the run row                | **Job (processor)** | The job returns a `WorkflowRunResult`; `PlansProcessor` settles every outcome the same way.                                                                                                                                                                                                                                                                                                                 |
| **The work of step 2**              | **Worker**          | One `runDriverAsync` invocation per attempt, in the run's worktree, with the § 3 prompt.                                                                                                                                                                                                                                                                                                                    |

Steps the skill does outside the table, also job-owned: plan `IN_PROGRESS` (already done by the
processor's `promoteParentPlanToInProgress`), follow-up tasks (step 6, from the result file), the
three-way close, the convention review and its fix tasks (§ 13), squash onto the fetched
merge-base, the single push and the draft PR, and per-task model routing.

**Guards against a worker that ignores its prompt.** The prompt says "do not change OT status, do
not commit", but a CLI that loads the repo's MCP config could still reach OT — and a worker that
completes the last open task auto-closes the plan `COMPLETED`, which the server never reconciles
downward. So the guard is two layers:

1. **Prevention.** The worker's env carries no full-access OT credential. Its OT MCP token
   (`OPENTHROTTLE_MCP_AUTH_TOKEN`) is a short-lived (8h) JWT minted per run for the run's actor
   user with a `readOnly` claim, and `GlobalAuthGuard` refuses every GraphQL mutation (judged by
   the parsed operation type) and every non-GET/HEAD/OPTIONS REST call made with it as
   `READ_ONLY_CREDENTIAL`, so the worker can search and read but never write. A run with no
   actor user gets a non-empty placeholder token instead (a blank would make the MCP launcher
   self-load the full token from `.env`); the other `OPENTHROTTLE_*` token variables stay blank.
2. **Detection**, after every attempt, deterministically:
   - **Branch changed, or HEAD moved** → the worker switched branches or committed. The job checks
     out the run's branch and `git reset --soft <taskStartSha>` (keeps the changes, drops the
     commits), and logs a warning.
   - **Task or plan status changed** → the job restores the task to `IN_PROGRESS` and the plan to
     `IN_PROGRESS`, and logs a warning. Other tasks' statuses are compared against the boundary
     snapshot; a change is logged, not reverted (a human may have made it).

---

## 3. Worker prompt

Built from the task row only, plus the job's own operating instructions. No slash command and no
skill reference, so it works on every registered driver (claude, codex, cursor, gemini, opencode,
grok, antigravity). The prompt never _assumes_ a tool. When the run has tools beyond the shell, a
`# Tools available in this run` section lists the ones actually resolved for this run and driver,
and the `# Verifying UI changes` section appears when a task asks for it (§ 14). Derived from the skill's
[The delegation prompt must stand alone](../../skills/ot-loop/references/model-routing.md#the-delegation-prompt-must-stand-alone).

```text
You are working one task from a plan, inside a git worktree at the repository root.

# Task
<task.title>

<task.description, verbatim>

# Acceptance criteria
- <requirementsJson[0]>
- <requirementsJson[1]>
...
(omitted entirely when requirementsJson is empty)

# Operator guidance
<STEER and QUEUE message bodies claimed at this boundary, verbatim, oldest first>
(omitted when there are none)

# Previous attempt failed validation
Command: <command>
Exit code: <n>
Last <k> lines of output:
<tail>
(present only on a retry; see § 6. A retry after a failed browser check carries
"# Previous attempt failed UI verification" instead: the reason, the evidence paths and a line
asking for a fix and a new check; see § 14)

# Tools available in this run
These MCP servers are pre-approved for this run. They are optional: the shell is always available.
- <server name>
(omitted when the run has no MCP server; lists exactly the resolved set, § 14)

# Verifying UI changes
This task has acceptance lines that ask for a browser check:
- <each `ui:` requirement, verbatim>

<available: a server is ALREADY running at <baseUrl>, signed in (storage state at <path>, or "needs
no sign-in"); do not start, stop or restart it and do not sign in. Check each line in a real
browser: with the playwright tool when it is in the tools list above, otherwise with
`pnpm run ui:verify -- --path <p> [--expect-…]` (env already set; one concrete example is given).
Save every screenshot under <evidenceDir>/, then fill "verification" in the result file.>
<unavailable: the reason, then: finish the code work normally and set verification to
{ "kind": "ui", "status": "unavailable", "reason": <the reason>, "evidence": [] }. Never write
"blocked" for lack of a browser: a blocked result discards the work.>
(omitted unless a requirement starts with `ui:`; § 14)

# Repository rules
Follow the repository's own AGENTS.md / CLAUDE.md / CONTRIBUTING.md. In particular, where they
apply: use the repo's generators before hand-writing files; no `as` casts or `any`; no deep package
imports; `import type` at the top level. You may run the project's checks for your own feedback,
one at a time.

# Hard rules
- Do NOT change any plan or task status in any tracker, and do NOT commit, push, or open a PR.
  The caller owns all of that.
- Do NOT edit files under .ot-loop/ other than the result file below.

# When you finish, write .ot-loop/result.json
<the § 5 schema, inlined as a JSON example with field notes, including that a "blocked" or
"skipped" result discards uncommitted changes to .ot-loop/patches/<taskId>.patch>
Write it last. If you cannot finish, write status "blocked" with the reason.
```

The field notes also document the optional `verification` field (§ 14): include it only when the
prompt has a `# Verifying UI changes` section, omit it otherwise.

The repo rules paragraph is the generic form of the skill's line. A repository can extend it later
through the same config file as validation (§ 6); not needed for v1.

---

## 4. Thin tasks

The skill does a too-thin task in the parent. The job has no judgment to do that with, so:

**Rule:** a task whose trimmed `title` + `description` together are shorter than **60 characters**
_and_ whose `requirementsJson` is empty is set `BLOCKED` with summary `task row too thin to delegate: add a
description or acceptance criteria`, without invoking the worker. The loop then continues to the
next task. The thresholds are constants in the loop package.

---

## 5. Result file

**Path:** `<worktree root>/.ot-loop/result.json`.

Before the first attempt the job creates `.ot-loop/` containing a `.gitignore` of `*` — the same
self-ignoring trick as `.ot-pr-draft` (`preparePlanRunPrDraftDir`) — so nothing inside it can ever
be staged, in any repo, without editing the repo's own `.gitignore`. Before **every** attempt the job
deletes any existing `result.json`, so a stale file from an earlier attempt can never be read as
this one's. After reading, the job deletes it again. The commit step additionally asserts that no
staged path starts with `.ot-loop/`.

### Schema (version 1)

```json
{
  "version": 1,
  "status": "done",
  "reason": "Implemented the parser and its tests.",
  "commitMessage": "feat(openthrottle-agentic-loop): parse the worker result file",
  "followUps": [
    {
      "title": "Stream validation output in 4 KB batches",
      "description": "plan_output receives one row per chunk; batch it.",
      "category": "implementation"
    }
  ]
}
```

| Field           | Type                               | Required          | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | ---------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`       | `1`                                | yes               | Schema version. Any other value is malformed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `status`        | `"done" \| "blocked" \| "skipped"` | yes               | `done`: the worker believes the task is finished — the job still validates. `blocked`: the worker cannot finish; the task goes `BLOCKED` without validation or retry. `skipped`: honoured **only** when this attempt's prompt carried operator guidance (§ 9); otherwise treated as `blocked`.                                                                                                                                                                                                                    |
| `reason`        | string, 1–2000 chars after trim    | yes               | One-paragraph summary. Becomes the task `summary` and the plan-output line.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `commitMessage` | string \| null                     | yes (may be null) | A conventional-commit message (header, optional body). No `Plan-Id:`/`Task-Id:` footers — the job adds them — and no attribution trailers. Checked by § 7.                                                                                                                                                                                                                                                                                                                                                        |
| `followUps`     | array, max 10                      | yes (may be `[]`) | Work the task revealed. Each item: `title` (string, 1–200), `description` (string, ≤ 4000), `category` (string \| null). Created with `createTasks` **after** the commit succeeds and **before** the task's `COMPLETED` flip (the last-open-task auto-close gotcha), appended after the plan's max `sortOrder`. On a `blocked` result they are still created, as `PENDING` tasks — they are what a human needs to unblock it. On a failed attempt (retried) they are discarded, so retries cannot duplicate them. |

Unknown extra keys are ignored (forward compatibility); the JSON must be an object.

### Failure semantics

The parser returns a discriminated union, never throws:

```ts
type WorkerResultRead =
  | { readonly kind: 'ok'; readonly result: WorkerResult }
  | { readonly kind: 'missing' }
  | { readonly kind: 'malformed'; readonly error: string };
```

- **`missing`** or **`malformed`** — a failed attempt. It consumes one retry; the retry prompt's
  "Previous attempt failed" section says the result file was missing or names the schema error.
  After the last retry the task goes `BLOCKED` with `worker did not produce a valid result file:
<error>`.
- A worker process that exits non-zero, times out, or returns the driver's `<promise>ERROR</promise>`
  sentinel is treated the same way, with the driver's tail as the failure text — **except** that the
  job checks `signal.aborted` first: an aborted attempt is a cancel (§ 9), never a failed attempt.
- **`blocked`** — no validation, no retry: the task goes `BLOCKED` with `reason`.

### Uncommitted work on a task that does not complete

A task that ends `BLOCKED` or `SKIPPED` (or is cancelled, § 9) may leave changes in the worktree
that must not leak into the next task's commit. The job saves them as `.ot-loop/patches/<taskId>.patch`
(`git diff --binary <taskStartSha>` including untracked files, via `git add -N` first) and posts
the patch's `--stat` summary to plan output. A `BLOCKED` task's `summary` also gets a closing line
saying the changes were discarded and naming the patch (omitted when there was nothing to discard),
so a worker `reason` that describes an edit cannot read as if the edit landed; the worker prompt
(§ 3) states the same rule. The file lives only inside the worktree, which teardown
or the reaper eventually deletes, so the plan-output summary is the durable record; a worktree that
ends with a BLOCKED task is kept by the existing cleanup policy. It then restores the worktree to `taskStartSha` (`git reset --hard` + `git clean -fd`,
which never touches ignored paths, so `.ot-loop/` survives). This only ever runs inside the run's
own provisioned worktree. A run that opted out of a worktree (no `tuning.worktreeName` on the job payload, the
`disableWorktree` discriminator — not `skipWorktreeSetup`, which is stripped) is **rejected at
enqueue** for the OT Loop runner rather than resetting a human's checkout (see § 6 on why rejection
happens at enqueue).

---

## 6. Validation policy

**Resolution order** (first hit wins):

1. `runConfigJson.run.validationCommands` on the plan (per plan override).
2. `.openthrottle/ot-loop.json` committed in the target repository — `{ "validation": { "commands": [...] } }` (per repository; works for foreign, non-Nx repos with no server schema).
3. **Nx default** when the worktree has an `nx.json`: three commands, in order —
   `pnpm nx affected -t lint --base={taskStartSha} --parallel=1`, then `typecheck`, then `test`.
   `--base` alone makes Nx include committed, uncommitted and untracked changes since the task
   started, which is exactly this task's scope. The package manager prefix comes from the repo's
   lockfile (`pnpm-lock.yaml` → `pnpm`, `package-lock.json` → `npx`, `yarn.lock` → `yarn`).
4. **None** → the enqueue is rejected with
   `OT Loop needs a validation command: set run.validationCommands on the plan or add .openthrottle/ot-loop.json`.
   The runner never marks a task done without validation, so it refuses to run rather than skip it.

**Where it is checked.** Resolution runs at **enqueue** in `plan-enqueue.service` (against the base
checkout, which has the same committed `.openthrottle/ot-loop.json`) and rejects there. By the time
the job runs, `process()` has already moved the plan to `IN_PROGRESS`, and the processor's `failed`
branch does not reset it, so a run-time rejection would strand the plan. The job re-resolves at start
(the worktree is authoritative) and, if it still finds nothing, returns `failed` /
`workflow_input_required`; for this runner the processor's failed branch also returns the plan to
the status it had before the run.

The same file carries `setup.commands` (run once per run before the first task — e.g. this
monorepo's `pnpm nx run-many --target=codegen-graphql --all`, without which a fresh worktree's tests
cannot collect) and `finalValidation.commands` (whole-plan validation before finalize, the skill's
Finishing step 2). There is no Nx default for either: this repository commits its own
`.openthrottle/ot-loop.json`. A red setup command fails the run (same stranding rule: plan status
restored). A red final validation creates a `BLOCKED` task _Final validation failed_ carrying the
tail, so the three-way close ends the plan `BLOCKED` and the PR stays draft.

Finishing step 2 in the skill also runs the `ot-code-review` convention review after the gate; the
job does the same after a green final validation (§ 13).

`{taskStartSha}` is the only placeholder, substituted shell-escaped.

`resolveOtLoopCommands` (in `openthrottle-agentic-loop`) returns `resolved`, `none` or `invalid`. A
malformed `.openthrottle/ot-loop.json` (or empty `validation.commands`) is `invalid` with a message
naming the problem, not a throw, and the plan override does not mask it because `setup` and
`finalValidation` always come from the file. With no lockfile the Nx default uses `npx`. A command
killed by its timeout is red with exit code 124.

**Execution.** Commands run strictly one after another in the worktree, never concurrently with each
other or with the worker (shared `.nx` cache). The first non-zero exit stops the sequence: the
attempt is red. Each command has a timeout (default 30 min, `OtLoopRunTuning` can lower it later)
and receives the run's abort signal. Output streams to plan output tagged with `taskId`.

**Retries.** `maxRetries` default **2** (three attempts in all), clamped to 0–5. On red the worker is
re-invoked with the "Previous attempt failed validation" section carrying the failing command, its
exit code and the **last 200 lines, capped at 16 KB**, ANSI codes stripped. After the last red
attempt the task goes `BLOCKED` with summary `validation failed after <n> attempts: <command> exited
<code>` and the tail is appended to plan output. The run continues with the next task; the plan ends
`BLOCKED` by the three-way close.

---

## 7. Commit policy (summary — implemented in plan task 5)

- Message: the result file's `commitMessage`. It is checked with the repo's commitlint when the repo
  has a commitlint config (`pnpm exec commitlint` on a temp file); a repo without one accepts any
  non-empty header. Attribution trailers are stripped by the repo's own `commit-msg` hook anyway.
- Missing or rejected message: fall back to `<type>: <task title>` with `type` from the task
  category (`implementation`→`feat`, `documentation`/`docs`→`docs`, `test`/`testing`→`test`,
  `refactor`→`refactor`, else `chore`). The subject is lower-cased on its first character (so
  `config-conventional`'s `subject-case` accepts it) and the header capped at 100 characters.
- **Commit failures have their own budget.** If commitlint rejects the fallback too (e.g. a required
  scope), or a pre-commit hook (lint-staged, the folder-vocabulary or component-shape gates) rejects
  the commit, the hook/commitlint output goes back to the worker as a fix-up attempt — **one** such
  attempt per task, not drawn from `maxRetries`, followed by a full re-validation. A second commit
  failure ends the task `BLOCKED` with the hook output.
- Order per task: commit → create follow-ups → flip `COMPLETED`. A failed commit therefore can never
  leave follow-ups behind for a task that did not complete.
- Footers `Plan-Id: <planId>` and `Task-Id: <taskId>` appended by the job. Hooks run; never
  `--no-verify`.
- Finish: fetch `origin/<base>`, squash onto the **merge-base** with the freshly fetched ref, verify
  the squash diff only touches files this branch's commits touched (the #590 guard), push once,
  open a **draft** PR.
- **Re-runs on an already-pushed branch.** Finalize pushes without force. When `origin/<branch>`
  already exists (a BLOCKED run was re-enqueued on its kept worktree), the job does **not** re-squash
  the pushed history; it squashes only the commits made after `origin/<branch>` into one and pushes
  that as a fast-forward. Force-pushing needs a human, so the runner never does it.
- `finalizePlanRun` is reused for push/PR/`.ot-pr-draft`, with a **new explicit parameter**:
  today `markReady` is derived as `!DRAFT_ONLY_REASONS.has(priorReason)`, so `workflow_complete`
  (and the `handoff_owed` retry) runs `gh pr ready`. Plan task 5 adds `markReady: boolean` to
  `FinalizePlanRunParams`; this runner always passes
  `false`. The prior reason stays truthful: every task resolved → `workflow_complete`; any task
  `BLOCKED` → `workflow_tasks_blocked`. Its `workflow_complete_handoff_owed` behaviour on a failed
  push/PR step is kept.

---

## 8. Model routing (summary — implemented in plan task 6)

One driver per run (`run.driver`). Model per task from
`skills/ot-loop/references/model-routing.json`: `lower(category)` → tier → model, miss or blank →
`default`; no category reaches `review`. If the tier's model is not valid for the run's driver
(`discoverModels`), the run's configured model is used instead. Whatever is passed to the driver is
exactly what `startWorkSession({ model })` records.

---

## 9. Cancel, inbox, heartbeat, usage limits

| Primitive               | Existing owner                                                                               | Where it fires in the loop                                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Heartbeat               | `PlansProcessor.startRunHeartbeat` (15 s timer)                                              | Unchanged. Independent of task progress, so a long worker attempt never looks stale.                                                                                                                                                   |
| Cancel — signal         | `PlanRunCancellationService.attach(planId)` + `CancelChannelService` pub/sub → `AbortSignal` | Passed to `runDriverAsync({ signal })` and to every validation command, so a Kill interrupts mid-attempt.                                                                                                                              |
| Cancel — durable marker | `plan_runs.cancel_requested_at`, read via `planRunsRepository.readCancelRequested(planId)`   | Polled at **every task boundary** (before selecting the next task) **and between attempts** of one task, covering a missed pub/sub message.                                                                                            |
| Inbox                   | `claimPlanMessages({ planId, planRunId, taskId })` GraphQL mutation                          | At every task boundary, **after** a clear cancel poll and **before** step 1 of the selected task, once — and again **between attempts** of one task, after the cancel poll, so guidance posted while an attempt ran reaches the retry. |

**On cancel** the job stops at once: a running worker or validation is killed through the signal,
the current task's changes are saved as a patch (§ 5), the task returns to `PENDING` (it was not
done, so `BLOCKED` would lie), and the job returns `{ reason: 'workflow_cancelled' }`. The processor
settles the row `CANCELLED`. No task is left `IN_PROGRESS`.

**Inbox messages — a deliberate Lockstep exception.** The skill has the parent interpret each
message ("skip the UI task" → that task `SKIPPED`; "stop after this one" → finish, then `CANCELLED`;
a `QUEUE` for a later task → a `create_tasks` entry). The job cannot interpret free text, so it
diverges, explicitly:

- Every claimed `STEER` and `QUEUE` body is acknowledged in plan output with the `taskId` and kept
  in a run-scoped **guidance list**. Because claiming is delivery, nothing may be dropped: the whole
  list is placed verbatim in **every** subsequent task's prompt under "Operator guidance" (STEERs
  first, then QUEUEs, oldest first) for the rest of the run, so a message meant for a later task
  still reaches it.
- The worker may answer guidance like "skip the UI task" with `status: "skipped"`, which the job
  honours only for an attempt whose prompt carried guidance.
- **Mid-attempt delivery goes through a hook in the worker.** The job only regains control between
  attempts, so it cannot deliver a message posted while the worker CLI runs. The spawned CLI can:
  the worker runner loads OT's hook payloads (`--plugin-dir`) and exports the run identity (`OPENTHROTTLE_PLAN_ID`, `OPENTHROTTLE_PLAN_RUN_ID`,
  `OPENTHROTTLE_TASK_ID`) into every attempt's env, and the `plan-inbox-claim` PreToolUse hook falls
  back to it when the transcript shows no `register_plan_run` (a headless worker never calls it).
  The hook claims before a destructive `Bash` call or a delegation and denies the call on a `STEER`.
- **Hook-claimed messages join the guidance list.** A message the hook claimed is `DELIVERED`, so
  the job's own `claimPlanMessages` never returns it. At every claim point the job first reads the
  run's `DELIVERED` messages (`planMessages`, filtered to this `planRunId`) and appends any whose id
  is not yet in the guidance list, narrated as `claimed in-worker`, so later prompts still carry
  them. A failed read is narrated and treated as none; it never stops the run.
- "Stop after this one" is **not** honoured by the job; the UI's message composer says so and points
  at **Cancel**, which is.

**Usage limits.** `runDriverAsync`'s `onUsageLimit` marks the attempt limited. The job kills nothing
further, keeps the worktree as is (no patch, no reset), returns the current task to `PENDING`, and
returns `WorkflowUsageLimitedResult`. The processor's existing `UsageLimitResumeService` schedules
the continuation; teardown is skipped for `workflow_usage_limited` and provisioning reuses the
worktree by name, so the continuation resumes in the same worktree. **Limitation:** today
`onUsageLimit` fires only for drivers whose `parseOutput` reports a limit (Claude), and only on a
normal close. On other drivers a usage limit looks like a failed attempt: it burns retries and can
end the task `BLOCKED` with the driver's message as the reason. A human re-enqueues. Detecting limits
for more drivers belongs in each driver's `parseOutput`, not in this job.

**Lifecycle hooks.** `beforeAll`/`afterAll` stay with the processor, unchanged. Per-iteration
lifecycle events are not emitted by this runner in v1; that is a known gap, and is listed in the
run's plan output on start.

---

## 10. Output streaming

The job passes `onChunk` to
`runDriverAsync` and to every validation command, and forwards it to `PlanOutputStreamService`
tagged with `taskId`. Chunks are batched (flush at 4 KB or 2 s) so a chatty CLI does not write a row
per line.

### 10.1 Chunk kind and attempt (plan 540c8b5e)

A task's output is one flat stream unless each chunk says what it is and which attempt produced it.
The run view needs both to group a task into attempts
(`Attempt 1 · worker 1m 17s · validation: lint ✗`).

**Attempt travels in `plan_output_stream.iteration`.** The column has existed since migration 007
and nothing in the OT Loop path writes it. An agent
_may_ pass one through `append_plan_output`, which is why the UI keeps showing `#N` for chunks that
have no kind. Inside a task the loop writes the 1-based attempt number; retries and the commit-fix
attempt each count. Plan-scoped loop lines (setup, finalize) leave it null.

**Kind travels in a new nullable `plan_output_stream.kind` column**, `CHECK (kind IN ('loop',
'worker', 'tool', 'validation'))`, exposed as a nullable `kind` field on `PlanOutputStreamChunk`
and an optional `kind` on `AppendPlanOutputInput`.

| Kind         | Written by                                      | Content                                                    |
| ------------ | ----------------------------------------------- | ---------------------------------------------------------- |
| `loop`       | `LoopClient.narrate`, the orchestrator's `say`  | `[ot-loop] …` status lines                                 |
| `worker`     | the worker runner's batched sink                | agent prose                                                |
| `tool`       | the worker runner's batched sink                | runs of consecutive `→ Tool arg` lines, split out of prose |
| `validation` | the command validator, setup and final commands | start line, one summary line per command, red tail         |

**Why a column and not an encoding.** The alternative was a marker inside `content`
(`[ot-loop:worker] …`), the way loop lines already carry `[ot-loop]`. It was rejected:

- The marker would reach every other reader of `content` — `get_plan_output`, semantic search,
  retention exports — and each would have to strip it. A column is invisible to readers that do not
  ask for it.
- `content` is free text that agents write through `append_plan_output`. An agent echoing a
  log line could forge a kind by accident; a column it never sets cannot be forged.
- A typed, `CHECK`ed column lets the UI switch on a union instead of parsing text, and lets a later
  `get_plan_output(kind: …)` filter in SQL.

The cost is one additive migration, a GraphQL field and codegen — a plan task of its own.

**Existing rows are unaffected.** Every row written before the column has `kind = null`. The run view
groups by attempt only the task chunks that carry a kind; a null-kind chunk renders exactly as it
does today, `#iteration` header included. No backfill: historical OT Loop rows stay flat.

**Tool lines are split server-side.** The drivers already render a tool call as one `→ Tool arg`
line (plan 8a529290). The worker runner splits each batch at line boundaries into prose and tool
runs and writes each run as its own chunk, so a batch yields a handful of rows, not one per line.
Splitting in the UI instead would leave `kind` unable to say what a chunk is.

**Loop lines name tasks by title**, never by UUID, and an `attempt N failed` line carries the
reason: the failing command and its first error line for validation, the message for a worker
failure, the first line of the commit output for a commit failure.

---

## 11. Schema and migration needs

**No database migration for the job itself** (the chunk `kind` column of § 10.1 came later, in
its own migration). The run tuning is carried in the BullMQ payload and in `run_config_snapshot`;
`run_kind` keeps its in-process meaning; the `plan_runs.driver` CHECK names the drivers a run can
use.

**Schema work that was needed:** the strict Zod schemas in `packages/openthrottle-plan-config`
(storage and snapshot), their types, `plan-run-config-ui.ts`, and the snapshot → job-input
round-trip (`orchestratorJobInputFromSnapshot`) accept and carry the `run` block with its
validation fields. The GraphQL enqueue input carries the same tuning.

---

## 12. Review record

Reviewed with opus-4.8 (2026-11-09) before implementation, against the code. All 16 findings were
resolved in this doc:

| #   | Severity   | Finding                                                                                                                                | Resolution                                                                    |
| --- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1   | blocker    | A new `OT Loop` job name is invisible to cancel (`isPlanRunBullJobName` allowlist), and resume/reproject re-enqueue under the old name | § 1: one job name for every run                                               |
| 2   | blocker    | Plan-config and snapshot Zod schemas are `.strict()`; reproject drops unknown keys                                                     | § 1, § 11: schema task added to the plan; round-trip tests required           |
| 3   | blocker    | `finalizePlanRun` has no "never ready" mode                                                                                            | § 7: new explicit `markReady` param; truthful reason mapping                  |
| 4   | should-fix | Re-squashing an already-pushed branch makes every re-run non-fast-forward                                                              | § 7: squash only commits after `origin/<branch>`                              |
| 5   | should-fix | Workspace setup is private to the previous runner service                                                                              | § 1: extract `PlanRunWorkspaceService`; branch point named                    |
| 6   | should-fix | Wrong opt-out discriminator                                                                                                            | § 5: no `tuning.worktreeName`                                                 |
| 7   | should-fix | A start-time failure strands the plan `IN_PROGRESS`                                                                                    | § 6: reject at enqueue; failed branch restores plan status                    |
| 8   | should-fix | A worker with OT MCP can auto-close the plan                                                                                           | § 2: strip OT credentials from worker env; restore plan status; check branch  |
| 9   | should-fix | Ending "the" session could end the processor's run session                                                                             | § 2: separate per-task session rows                                           |
| 10  | should-fix | Usage limits only detected for Claude; an abort looks like an error                                                                    | § 5, § 9: abort check first; limitation documented                            |
| 11  | should-fix | Inbox handling departs from the skill and loses later-task guidance                                                                    | § 9: run-scoped guidance list carried forward; marked as a Lockstep exception |
| 12  | should-fix | Fallback commit fails `subject-case`; hook failures unhandled; follow-up duplication                                                   | § 7: lower-case, separate commit-fix budget, commit → follow-ups → COMPLETED  |
| 13  | should-fix | No setup (codegen) or whole-plan validation                                                                                            | § 6: `setup` and `finalValidation` commands; red final → BLOCKED task         |
| 14  | nit        | Patches non-binary and ephemeral                                                                                                       | § 5: `--binary`, stat summary to plan output                                  |
| 15  | nit        | Resume claim about who holds `IN_PROGRESS` was false                                                                                   | § 2: log the prior holder                                                     |
| 16  | nit        | `mode: 'task'`, title in thin rule, follow-ups on BLOCKED                                                                              | § 1, § 4, § 5                                                                 |

The reviewer confirmed `nx affected --base=<sha>` unions the committed diff since that sha with
uncommitted and untracked files.

---

## 13. Convention review (Finishing step 2)

OT plan `f66ad577`. The skill's Finishing step 2 runs `ot-code-review` after the full gate, turns its
`fix before PR` findings into plan tasks, re-runs the review once, and puts whatever still fires and
every `suggestion` in the PR body. The job does the same, with these decisions.

**When it runs.** After the loop's outcome is `complete` **and** the final validation (§ 6) is green,
before the plan status is written and before `finalizeOtLoopRun`. It is skipped, with one plan-output
line saying why, when:

- the outcome is `tasks_blocked` (a red final validation included): the plan ends `BLOCKED` anyway
  and a human picks it up;
- the run is task-centric (`mode: 'task'`): fix tasks would fall outside the selected task;
- the branch has no commits beyond the merge-base with the fetched `origin/<base>`;
- the worktree has no review skill: neither `skills/ot-code-review/SKILL.md` nor
  `.agents/skills/ot-code-review/SKILL.md` exists. A foreign repo gets the review only when the skill
  was injected (docs/monorepo/foreign-workspace-skill-injection.md).

**Invocation: one driver turn per pass.** The reviewer is the run's driver (`run.driver`), invoked
through `runDriverAsync` in the worktree exactly like a worker attempt (same env: OT credentials
blanked, run identity exported, hook payloads loaded). Its prompt is built by the loop package and,
like the worker's (§ 3), names no slash command and no MCP, so every driver can run it:

```text
You are reviewing a branch against this repository's house conventions. Do not change any file.

Read <skillPath> and follow its Procedure on the committed diff `git diff <mergeBase>...HEAD`
(the change under review). Run its machine checks one at a time. Skip its "In OpenThrottle"
follow-up filing and outcome reporting: the caller does both.

# When you finish, write .ot-loop/review.json
<the schema below, inlined as a JSON example with field notes>
Write it last. If you cannot complete the review, write status "failed" with the reason.
```

Output streams to plan output with `kind` `worker` / `tool` and no `taskId` (a plan-scoped pass).

**Result file** `.ot-loop/review.json` (inside the self-ignoring `.ot-loop/`, cleared before and
after each pass), schema version 1:

```json
{
  "version": 1,
  "status": "reviewed",
  "reason": "Six lenses over 14 files; two findings.",
  "findings": [
    {
      "severity": "fix_before_pr",
      "id": "dup-02",
      "location": "packages/foo/src/utils/guards.ts:12",
      "message": "hand-rolled isRecord; import it from @openthrottle/nodejs-utils",
      "rule": "docs/monorepo/code-style.md#shared-helpers-come-from-nodejs-utils"
    }
  ],
  "outOfScope": [
    "applications/x/app/legacy.ts:40 · place-01 · pre-existing utils/ component"
  ]
}
```

`status` is `reviewed` or `failed`; `reason` 1–2000 chars; `findings` at most 50, each with
`severity` (`fix_before_pr` | `suggestion`), `id` (catalog id, 1–40), `location` (1–300),
`message` (1–1000) and `rule` (string or null); `outOfScope` at most 20 strings. Unknown keys are
ignored. The parser returns `ok` / `missing` / `malformed`, never throws, like § 5.

**Model.** The pass routes as a synthetic task of category `review` through the same router as the
tasks (§ 8): `review` → the `escalate` tier → **opus**, and the run's model when opus is not valid for
the driver. The router has no path to the `review` tier, so the job can never select fable; a human
who wants fable for a review runs the skill interactively. The work session for a pass is the
processor's run session; no task session is opened (there is no task).

**Read-only guard.** The reviewer is told not to edit, and the job does not trust it: HEAD and branch
are recorded before the pass, and afterwards a moved HEAD or switched branch is restored
(`restoreHead`, § 2) and a dirty tree is reset (`git reset --hard` + `git clean -fd`, which keeps
`.ot-loop/`) to that sha, with a warning in plan output. A review can never land code.
The one exception to "never blocks" below: if that reset itself fails, the run fails, because a
staged change left by the reviewer would otherwise ride into the squash.

**Cost cap.**

- **At most two passes per run**: the first review and the one re-run. Never a third.
- **Time**: each pass has its own timeout, default **15 min**, the lower of that and the run's
  `iterationTimeoutSeconds` when set. A timed-out pass is a failed pass.
- **Fix tasks**: at most **10** per run, from the first pass only. Findings past the cap are not
  dropped: they go in the PR body as still firing.
- No token cap: drivers do not expose one uniformly, so time and pass count are the bound.

**Findings to tasks.** After pass 1, each `fix_before_pr` finding (up to the cap) becomes one
`PENDING` task: title `Fix review finding <id> at <location>` (capped at 200), description the
finding's message, rule and a line saying to fix only that finding, category `refactor` (default
tier). Before creating them the job reopens the plan (`PENDING` then `IN_PROGRESS`), because the last
task's `COMPLETED` flip already closed it. It then runs the loop again over the same deps: the new
tasks are worked, validated and committed exactly like any other (§§ 3–7), each with its own
`Task-Id:`. When that loop ends `complete`, the final validation runs again and, green, pass 2 runs.
Pass 2 creates no tasks.

**Outcomes of the second loop** follow the normal close: `tasks_blocked` (a fix task failed, or the
re-run final validation went red) ends the plan `BLOCKED` with the draft PR; `cancelled`,
`usage_limited` and `failed` pass through as in § 9. A usage-limited continuation resumes the fix
tasks like any other; the resumed run's review starts again from pass 1, which is the one place the
two-pass cap is per job rather than per plan.

**What reaches the PR body** (`finalizeOtLoopRun` → `buildPlanRunPrBody`, a `review` parameter; the
OT Loop PR is always a draft, § 7, so "stays in draft" needs nothing extra):

- Under the template's `## Review focus` heading (appended when the template has none), a
  `### Convention review` block: the last pass's `suggestion` findings, then the `fix_before_pr`
  findings still firing (pass 2's, plus pass 1's past the cap) under **Still firing**, then
  `outOfScope` under **Out of scope**, each one bullet in the skill's line format.
- A pass that failed, timed out or was skipped says so there in one line (`Convention review did not
run: <reason>`), so a reader can tell a clean review from a missing one. A clean pass says
  `Convention review: clean`.
- An agent-written `.ot-pr-draft` body gets the same block appended under its own `## Review focus`
  (or a new one).

**Failure never blocks the PR.** A missing or malformed result, a non-zero exit, a timeout, or a
reviewer error is narrated, recorded for the PR body, and the run goes on to finalize as if the
review had been clean; it never creates a `BLOCKED` task and never fails the run. An **aborted** pass
(cancel) is a cancel, as in § 5. A usage limit during a pass is narrated and treated as a failed
pass: the work is done, so the PR still opens.

**Out of scope for the job.** The skill's step 5 (file a `follow-up` plan per recurring finding
class) and its outcome telemetry need OT access the reviewer does not have and judgment the job does
not; `outOfScope` lines in the PR body are the record, and a human files plans from them.

---

## 14. Worker tools and UI verification

OT plan `6a65aab2`, decided 2026-11-29 (grilled with the plan owner). It replaces the earlier rule
that "the OT Loop worker uses no MCP".

### Why the old rule went

Headless plan run `01a22518` (plan `04b89818`) blocked three browser-verify tasks. Each worker
reported some form of "no built-in browser… the Maestro device and flow calls were denied
permission… no Playwright", and two of them discarded a correct one-line fix to
`.ot-loop/patches`. The checkout was trusted, so the worker _did_ load the repo's MCP servers. The
calls were denied because a headless driver has nobody to approve them: the claude driver runs
`-p --permission-mode acceptEdits` with an `--allowedTools` that lists only shell patterns. The
"no MCP" rule protected against three real risks, and each has a narrower guard:

| Risk                                                              | Guard kept                                                                                                                                                                     |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The prompt must work on every driver                              | The prompt names only tools resolved for _this_ run and driver, never a fixed list. A shell command (`ui:verify`) is always the fallback.                                      |
| An untrusted repo's own MCP config can launch arbitrary processes | Unchanged: an isolated checkout never gets **repo-defined** servers. It can still get **user-defined** ones (below), which the user chose and which do not come from the repo. |
| The worker must not change OT status                              | OT MCP is **read-only** for the worker: its token carries a scope the server refuses writes for. The detection layer (§ 2) stays as the backstop.                              |

### Which tools a worker gets

The job resolves one **tool set** per run, then hands it to the driver **pre-approved**:

1. **Repo servers.** On a trusted checkout, `.agents/agent-config.json`'s `defaultOn` servers, as
   today. An isolated checkout gets none.
2. **User servers.** A tool set the user keeps in OT (user-level, applied to every repo, trusted or
   not), merged on top. The storage and UI for it are a follow-up plan. Until it lands, only repo
   servers apply.
3. **OT MCP, read-only.** Always present when the server is reachable, with the read-only scope.

Pre-approval is per driver and covers **exactly** the resolved set, nothing wider. For claude,
`--allowedTools` gains one `mcp__<server>` entry per server. For cursor, the existing
`--approve-mcps --trust`. Each other driver uses its own non-interactive approval, and a driver that
cannot pre-approve MCP gets the shell-only set, with the gap narrated once at run start. Cross-agent
parity follows the repo rule: `.agents/agent-config.json` is the one place a server is declared.

`.agents/agent-config.json` gains **Playwright MCP** (`@playwright/mcp`, headless Chromium,
`defaultOn: true`), pinned to an exact version (`@playwright/mcp@0.0.86`) on purpose: it is
pre-approved for headless workers, so a floating `@latest` would run whatever npm published last.
It is the same engine as `ui:verify`, so both paths produce the same behavior and the same
evidence.

### UI verification

- **Opt-in.** A task asks for it with acceptance lines (`requirementsJson` entries) that start with
  `ui:`, for example `ui: /evals shows the EvalsToolbar`. The job reads them before the worker runs,
  and nothing else in the task row triggers it.
- **Server.** The job owns it. It boots **lazily**, before the first task with a `ui:` line, using
  the repo's `uiVerification.serve` command on the worktree's allocated ports. The job waits for
  `readyPath`, shares the server with every later task and stops it on every settle path (done,
  blocked, cancel, crash). A boot failure is narrated and makes verification `unavailable`. It never
  fails the run.
- **Database.** The primary's shared DB by default. If the branch adds a migration (any new file
  matching the repo's `uiVerification.migrationsGlob` since the merge-base), the job runs the repo's
  `uiVerification.serve.isolate` command before booting. In this repo that is
  `pnpm worktree:db isolate`, which gives the run its own Postgres and Redis and migrates and seeds
  them. Branch migrations never run against the shared DB. A repo that sets neither key gets no
  migration detection and no isolation.
- **Auth.** The job signs in once, through the app's real login form, as a dedicated
  **read-only UI user**, and writes a Playwright `storageState` to `.ot-loop/ui/storage-state.json`.
  Both the Playwright MCP and `ui:verify` load it. `bootstrap-default-user` and the hosted
  `bootstrap` seed that user
  (`OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL`, default `ui-verify@openthrottle.ai`, and
  `OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD`; without the password it skips the user) with the
  `read-only` role (migration 210). The role grants every `*:read` permission, and login signs a
  token for anyone holding it with the same `readOnly` claim as the worker's OT token (§ 2), so
  `GlobalAuthGuard` refuses every GraphQL mutation and non-GET REST call the session makes with
  `READ_ONLY_CREDENTIAL`. The session reads the whole app, and cannot write through it whatever the
  worker does. Two consequences: the user's own data (repositories, workspace settings,
  conversations, preferences) is its own, not the seeded admin's, so user-scoped pages show their
  empty state; and live updates are off, because minting the graphql-ws token is a mutation too. No
  credential appears in the prompt or the worker env: the `OPENTHROTTLE_BOOTSTRAP_UI_USER_*` and
  the admin `OPENTHROTTLE_BOOTSTRAP_USER_*` variables are blanked there like the OT tokens (§ 2).
  This is defense in depth, not isolation: a worker on the same machine can still read a `.env` on
  disk, which is why the server-side refusal, not the blanking, is what keeps the session read-only.
- **Worker env.** `OT_LOOP_UI_BASE_URL`, `OT_LOOP_UI_STORAGE_STATE` and `OT_LOOP_UI_EVIDENCE_DIR`
  (`.ot-loop/evidence/<taskId>/`). The prompt's `# Verifying UI changes` section lists the task's
  `ui:` lines, says a server is already running (do not start another), and names the browser tool
  if one is resolved, with the repo's `uiVerification.verifyCommand` as the fallback (this repo:
  `pnpm run ui:verify --`; the prompt appends `--path <path> ...` to it). A repo without
  `verifyCommand` gets a prompt that names only the browser tool and says no verify command is
  configured; with no browser tool either, the task's verification is `unavailable`. The prompt shows the evidence dir
  worktree-relative; the result parser also accepts an absolute path inside the worktree and
  normalizes it.
- **`ui:verify`.** A repo command, headless Playwright Chromium. It takes the base URL, a path
  (`--path`, repeatable) and optional expectations (`--expect-testid`, `--expect-role`,
  `--expect-text`). It writes a full-page PNG per path plus `report.json` to the evidence dir, prints
  the same JSON, and exits non-zero on a failed expectation or an uncaught page error. A worker that
  checks with the MCP instead saves its screenshots to the same dir.

### Result contract (version 1, additive)

`.ot-loop/result.json` gains an optional field:

```json
"verification": {
  "kind": "ui",
  "status": "passed",
  "reason": "2/2 paths: /evals shows EvalsToolbar; /evals?repo=x keeps the filter",
  "evidence": [".ot-loop/evidence/<taskId>/evals.png"]
}
```

Limits, enforced by the parser (a violation is `malformed`, with a message naming the field, such
as `verification.status must be …`):

- `kind`: always `"ui"`.
- `status`: `"passed"`, `"failed"` or `"unavailable"`.
- `reason`: 1 to 2000 characters, as for the top-level `reason`.
- `evidence`: at most 20 relative paths, each under `.ot-loop/evidence/` with no `..` segment. Use
  `[]` when there are none.

The prompt requires the field whenever it has a `# Verifying UI changes` section and says to omit it
otherwise.

| `status`      | Meaning                                                                                                                                                                                                                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `passed`      | Every `ui:` line was checked in a browser and held. The task completes and its summary ends `Browser-verified: <n> ui line(s)`.                                                                                                                                                                                                                                                 |
| `failed`      | A check ran and did not hold. The attempt fails (a new attempt failure kind, `ui-verification`, carrying the reason and evidence paths); the retry prompt gets `# Previous attempt failed UI verification`. After the last retry the task goes `BLOCKED`: `ui verification failed after <n> attempts: <reason>` (reason cut to its first line). Shares the `maxRetries` budget. |
| `unavailable` | No browser, no config, or a server that did not boot. The task **completes**: validation and commit run as normal, the summary ends `Not browser-verified: <reason>`, and the PR body lists it. Never `blocked`.                                                                                                                                                                |

**Order.** The check runs before validation: the worker reports verification in the result file, so
it is known as soon as the result is read, and a failed browser check costs no validation run (the
retry redoes the work, then validation runs on the new attempt). Only a `done` result is judged;
`blocked` and `skipped` results behave as in § 5.

**Absent and ignored.** A missing `verification` field is valid (older workers). On a task with `ui:`
lines the job records it as `unavailable: worker reported no verification` and completes with the
`Not browser-verified:` line. A task with no `ui:` line ignores any `verification` field. The prompt
tells the worker that "could not verify" is `unavailable`, never `blocked`.

**Carried outcome.** `runTask` returns the recorded outcome (`{ status, reason, evidence }`, or
`undefined` for a task without `ui:` lines) on its `continue` step, and the loop keeps it per task id
for the PR body. A task blocked by a failed check carries `failed`.

### Evidence

`.ot-loop/` is self-ignored (§ 5), so evidence is never committed.

**Narration.** When a task's verification is judged (before validation, once per judged attempt),
the job writes one plan-output line tagged with the task:

- `ui verify: passed — <n> ui line(s)`
- `ui verify: failed (attempt <k>) — <first line of the reason>`
- `ui verify: unavailable — <reason>`

If the task's evidence directory (`.ot-loop/evidence/<taskId>/`) holds a readable `report.json`, the
line ends `, <passedPaths>/<totalPaths> paths, <consoleErrorCount> console errors` (the count is
summed over every path). A worker that checked with the browser MCP writes only screenshots, so the
report may be absent, and a malformed one is ignored: the line then has no suffix. The loop reads
four fields per path (`path`, `passed`, `consoleErrors`, `screenshot`) through the `ui:verify`
package's `parseUiVerifyReport`. That package's entry point is free of `playwright` (only the CLI
loads the browser), so the runner still does not depend on a browser tool.

**PR body.** The loop appends one record per task with `ui:` lines (title, `ui:` lines, outcome, the
parsed report) to a caller-owned list that survives loop re-runs; a task recorded twice keeps its
latest. finalize adds a `## Browser verification` section after the convention-review block and
before the `Plan-Id`/`Task-Id` footer, both in the host-written body and in an agent-written
`.ot-pr-draft` body. It is omitted when no task had `ui:` lines. It holds:

- one line saying screenshots are neither uploaded nor committed and stay in the run's worktree under
  `.ot-loop/evidence/` until teardown (uploading them is not done in v1);
- per task: a `###` heading with the title, `status` (`passed`, `failed (task blocked)` or
  `unavailable (not browser-verified)`), the `ui:` lines, the evidence (screenshot paths as inline
  code, relative to the worktree: those the worker reported, then the report's), one bullet per
  checked path with its pass/fail and console-error count when a `report.json` was found, and the
  `reason` for any status but `passed`;
- last, only when a task was `unavailable`, `Not browser-verified — click through these:` naming each
  such task with its `ui:` lines, so a reviewer knows what to check by hand.

### Foreign repos

`.openthrottle/ot-loop.json` declares the feature. Absent means every `ui:` task is `unavailable`:

```json
"uiVerification": {
  "auth": { "kind": "form", "path": "/auth" },
  "baseUrl": "http://localhost:{uiPort}",
  "migrationsGlob": "databases/*/migrations/**",
  "readyPath": "/",
  "serve": {
    "isolate": "pnpm worktree:db isolate",
    "start": ["pnpm worktree:serve server", "pnpm worktree:serve developer"],
    "stop": ["pnpm worktree:serve --stop"]
  },
  "uiPort": {
    "sources": [
      { "file": ".env", "key": "OPENTHROTTLE_DEVELOPER_PORT" },
      { "file": ".worktree-ports", "key": "OT_PORT_BASE" }
    ]
  },
  "verifyCommand": "pnpm run ui:verify --"
}
```

Four keys are optional, and each is what makes a repo's setup OpenThrottle-specific, so none is
hardcoded in the job:

- `serve.isolate`: the command that gives the run its own database. Absent means no isolation.
- `migrationsGlob`: a glob, relative to the repo root, of the migration files a branch may add (for
  example `db/migrate/**`). Isolation runs only when both `migrationsGlob` and `serve.isolate` are
  set and the branch adds a matching file. Absent means no migration detection.
- `verifyCommand`: the worker's shell fallback when no browser tool is resolved, as the command
  prefix the prompt follows with `--path <path> [--expect-...]` (so it ends in `--` when the runner
  needs one). Absent means the prompt names only the browser tool and says no verify command is
  configured.
- `uiPort`: where to read the worktree's UI port when `baseUrl` contains `{uiPort}`. See below.
  Absent with a `{uiPort}` placeholder means every `ui:` task is `unavailable: could not resolve the
worktree's ui port: the uiVerification.uiPort key is not configured`. A `baseUrl` without the
  placeholder needs no `uiPort`.

The three string keys are validated like the other keys: when present each must be a non-empty
string, else the run's config check fails. `uiPort` must be an object whose `sources` is a non-empty
array of `{ "file", "key" }`, else the same check fails.

`auth.kind` is `none` or `form`. A `form` sign-in opens `baseUrl + auth.path`, fills the page's
email and password fields (found by label, then by input type), submits, and counts only a URL
that has left the sign-in route as signed in; otherwise verification is `unavailable: sign-in
failed`. The credentials come from the job's own environment, never from the file or the worker:
`OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL` (default `ui-verify@openthrottle.ai`) and
`OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD`, the read-only UI user `bootstrap-default-user` seeds. The
hosted `bootstrap` (`applications/openthrottle-server/src/bootstrap.ts`) seeds it too, and the
compose `bootstrap` and `server` services both receive the two variables. The
job never falls back to the admin login. Without the password the verification is
`unavailable: no sign-in credentials in the job env: set OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD and seed the user (docs/workflows/ot-loop-job.md § 14)`. A foreign repo's app has no `read-only` role,
so its session is as capable as the account its operator puts in those variables: give it a
read-only account there. This repo
uses `/auth`, the developer app's sign-in route (the one an unauthenticated page redirects to).

A checkout set up before the UI user existed has no `OPENTHROTTLE_BOOTSTRAP_UI_USER_*` in its
`.env` (`setup` keeps an existing `.env`). Heal appends whichever of the two keys is absent, copying
the value from `.env.default`, and never changes a key that is present, even an empty one (an empty
password turns the UI user off). Then seed the user:

1. In a worktree run `pnpm worktree:heal`; in the primary checkout run `./scripts/setup.sh`, whose `setup.ts` does the
   same back-fill after its environment step (heal only runs in linked worktrees).
2. Run `pnpm database:bootstrap-default-user`.

`{uiPort}` is the worktree's allocated UI port, read from `uiPort.sources`: tried in order, the first
that yields a number wins. Each source names a `file` (a path relative to the worktree root; absolute
paths and `..` segments are refused at parse time and again at resolve time) and a `key`
(an env-style identifier) whose `KEY=value` line (optional quotes) holds the port. This repo lists
`OPENTHROTTLE_DEVELOPER_PORT` in `.env` (what `worktree:serve developer` binds), then `OT_PORT_BASE`
in `.worktree-ports` (the developer app is `base + 0`). Each `start` command runs in the worktree,
in order, and must return once its process is listening, which `worktree:serve` already does. The
job then polls `readyPath` on `baseUrl` until it answers with a status below 500. A malformed
block fails the run's config check like any other invalid `ot-loop.json` section.

The controller (`createUiServerController`) is a state machine: `idle`, `booting`, then `ready` or
`unavailable(reason)`. The first task with a `ui:` line triggers the boot, later tasks reuse the
outcome, and a failed boot is never retried within a run. A migration the first `ui:` task adds
itself is not seen at boot time (the worker has not run yet); only migrations from earlier commits
on the branch trigger the isolated database. `serve.stop` runs once from a `finally` around the
loop, so it covers done, blocked, cancel, usage limit and a throw, and a stop failure is narrated,
never thrown.

### Interactive parity

The skill's interactive loop uses the same contract: verify `ui:` lines with the agent's own browser
when it has one, otherwise with `pnpm run ui:verify`. It never blocks a task only because no browser
is available (`skills/ot-loop/SKILL.md`).
