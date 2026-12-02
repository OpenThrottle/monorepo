# Authoring OpenThrottle plans & tasks from your editor/agent (via MCP)

How to turn an idea into structured, executable work in **OpenThrottle (OT)** — from Cursor, Claude Code, or any MCP-capable editor or agent — using the `openthrottle-mcp` server. You author **plans** and **tasks** that land as rows in OT's database, then queue and execute them (OT Loop) with full git traceability.

> **Scope:** the mental model and the authoring loop (idea → plan → tasks → queue → commit → link). This guide does **not** re-document MCP registration mechanics — for that see [mcp-registration.md](./mcp-registration.md). The [`ot-plans` skill](../../.agents/skills/ot-plans/SKILL.md) is the canonical tool/traceability reference; this guide aligns with it and cross-links rather than diverging.

> **Hard rule — OT only, fail loudly.** Plans and tasks live in OpenThrottle **only**. Never write a plan or task as a Markdown file under `docs/` (or anywhere else). If `openthrottle-mcp` is unavailable, or `create_plan` / `create_task` fails, **report the error** — do not silently fall back to a `.md` file or skip. (Source of truth: [CLAUDE.md](../../CLAUDE.md), [AGENTS.md § OpenThrottle](../../AGENTS.md), and the MCP server's own instructions.)

## Contents

- [Who this is for](#who-this-is-for)
- [OpenThrottle is DB-backed PM software](#openthrottle-is-db-backed-pm-software) — the mental model
- [Connect your editor/agent to OT](#connect-your-editoragent-to-ot) — get oriented, then link the registration docs
- [Author plans & tasks via MCP tools](#author-plans--tasks-via-mcp-tools) — copy-pasteable tool usage
- [Queue, execute & trace](#queue-execute--trace) — OT Loop, output stream, Plan-Id/Task-Id, work-ledger commit recording
- [End-to-end worked example](#end-to-end-worked-example) — the whole loop in one narrative
- [See also](#see-also)

## Who this is for

Anyone who plans work in this monorepo from an AI editor or agent and wants that plan to be **real, queryable, executable state** — not a scratch file. If your editor speaks MCP, you can drive OT the same way regardless of vendor. The examples use tool names as they are exposed by `openthrottle-mcp`; the exact call syntax is whatever your client uses to invoke an MCP tool.

## OpenThrottle is DB-backed PM software

OpenThrottle is **project-management software backed by Postgres** (+ pgvector for semantic search). The `openthrottle-mcp` server is a thin, **GraphQL-only** boundary to `openthrottle-server`; every tool call you make is a query or mutation against real database rows.

The consequence worth internalizing: **plans and tasks are first-class rows, not documents.** A plan is not a Markdown file you write and commit — it is a row in `plans` with an `id` (UUID), and its tasks are rows in `tasks` that reference it. You create, read, and mutate them through tools, and you retrieve their content back the same way. (Schema details: [databases/openthrottle/README.md](../../databases/openthrottle/README.md).)

### Plans → tasks

- A **plan** is the unit of intent: a titled body of work with an `author`, `category`, `description`, optional `summary`, and a `status`. It gets a UUID on creation.
- A **task** is a unit of executable work belonging to exactly one plan (`plan_id` FK). Tasks carry their own `title`, `description`, `category`, `status`, `requirements`, optional `summary`, and a `sortOrder`.
- One plan has many tasks; a task never floats free of a plan.

### `sortOrder` is the canonical execution order

Tasks within a plan are sequenced by **`sortOrder`** (DB column `sort_order`, `INTEGER NOT NULL`), enforced unique per plan (`UNIQUE (plan_id, sort_order)`). This is not a cosmetic display order — it is the order plan runs, prompt injection, and every MCP list tool use to walk the plan.

- **Canonical sort:** `sortOrder ASC`, then `createdAt ASC` as a tiebreaker only.
- **Auto-assign on create:** omit `sortOrder` and OT appends `MAX(sort_order) + 1000` (first task → `1000`, next → `2000`, …). Batch creates preserve array order.
- **Re-sequence with the right tool:** use `reorder_plan_tasks` to renumber; never delete-and-recreate to reorder. Gaps (the `1000` stride) leave room for `update_task`'s gap-based inserts (e.g. `1500` between `1000` and `2000`).

### `wave` groups sortOrder into a concurrency layer — decide it while you author

`wave` is an optional integer (`>= 1`, nullable) on each task: the plan's claim that the tasks
sharing a wave number **may** be worked concurrently. It groups a `sortOrder` run; it never replaces
or reorders it, and — as of this writing — **nothing executes tasks concurrently from it**. Full
contract: [task-wave-encoding.md](./task-wave-encoding.md).

- **Set it per item in the same `create_tasks` call.** This is the only cheap moment: the batch is
  one atomic transaction, so the tasks don't have ids yet for a `depends_on`-style second pass, and a
  field that needs a second pass tends to stay empty. Decide `wave` in the same breath as `sortOrder`.
- **Same number = may run together.** Tasks 2 and 3 both `wave: 1` says "these are independent, go
  ahead and work them at the same time"; a task with no `wave` (the default, `null`) runs alone, in
  its `sortOrder` position — exactly like every plan before this field existed.
- **Never `0`; dense from `1`.** `wave: 1`, `wave: 2`, … — no reserved gaps, unlike `sortOrder`'s
  1000-wide stride.
- **Hook tasks (added via `add_hook`) are never waved** — leave `wave` unset on them.
- **When unsure, leave it `null`.** A wrong or missing wave never breaks anything; it just falls back
  to sequential, which is always correct, only slower.

### Status lifecycle

Both plans and tasks carry a `status` from a fixed enum. The canonical statuses are **`BACKLOG`**, **`BLOCKED`**, **`CANCELED`**, **`COMPLETED`**, **`IN_PROGRESS`**, **`PENDING`**, **`PROMOTED`**, **`SKIPPED`**, plus two for plans only: **`QUEUED`** (a Run-plan job is enqueued in BullMQ until the worker picks it up) and **`SCHEDULED`** (the plan has a run scheduled for later — see [What `SCHEDULED` means](#what-scheduled-means)).

The everyday task path is:

```text
PENDING ──▶ IN_PROGRESS ──▶ COMPLETED
   │             │
   │             ├──▶ BLOCKED   (waiting on something; record why in summary)
   │             └──▶ SKIPPED / CANCELED
   │
   └──▶ PROMOTED  (set by promote_task from any open status: the work continues as its own plan)
```

- You **drive lifecycle by updating `status`** (via `update_task` / `update_plan`), not by recreating rows.
- Transitioning into `COMPLETED` stamps `completed_at`; leaving `COMPLETED` clears it.
- "Remaining work" (e.g. `get_remaining_tasks_for_plan`) means any status that is **not** `COMPLETED`, `PROMOTED`, `SKIPPED`, or `CANCELED`.

#### What `SCHEDULED` means

`SCHEDULED` = **this plan has a run waiting to fire at a later time.** A plan holds it exactly while it has one `SCHEDULED` run (`plan_runs.status = 'SCHEDULED'` with a delayed BullMQ job).

- **Plans only, server-written.** Only scheduling a run writes it; tasks never take it. `update_plan` / `setPlanStatus` reject a manual `SCHEDULED` (re-sending `SCHEDULED` for a plan that already is one is a harmless no-op).
- **Only `PENDING` and `BACKLOG` plans can be scheduled.** Anything else is rejected with a GraphQL error whose `extensions.code` says why: `PLAN_ACTIVE` (the plan is `QUEUED` — a usage-limit resume wait included — or `IN_PROGRESS`), `PLAN_NOT_SCHEDULABLE` (`BLOCKED` or terminal) or `PLAN_ALREADY_SCHEDULED`. The error also carries `planRunId` and `scheduledFor` of the run already scheduled, when there is one.
- **At most one scheduled run per plan** (a partial unique index backs it). Scheduling again is `PLAN_ALREADY_SCHEDULED` unless you pass `replaceScheduled: true`, which cancels the old run and schedules the new one in one transaction — the plan stays `SCHEDULED`. Running now is `PLAN_ALREADY_SCHEDULED` unless you pass `cancelScheduled: true` to `enqueuePlanRun`, which cancels the scheduled run and enqueues a normal one.
- **Leaving it.** When the run fires the plan moves to `QUEUED` as for any run. Every other exit — cancelling the scheduled run, or the run settling `MISSED`, `SUPERSEDED` or with nothing to run — returns the plan to **`PENDING`**, whatever it was scheduled from.
- **Any status change away from `SCHEDULED` cancels the scheduled run.** Mark Complete, `update_plan`, a task going `IN_PROGRESS`, or the last task completing all move the plan on and cancel its run in the same write; `update_plan` says so in its response.

#### What `PROMOTED` means

`PROMOTED` = **not finished here; the work continued as its own plan.** `promote_task` writes it on the source task. It is the only way a task reaches `PROMOTED` — you do not set it by hand.

| Status      | Resolved (counts toward progress) | Terminal (no more work here) | Complete (the work was done here) |
| ----------- | --------------------------------- | ---------------------------- | --------------------------------- |
| `COMPLETED` | yes                               | yes                          | yes                               |
| `PROMOTED`  | yes                               | yes                          | **no**                            |
| `SKIPPED`   | yes                               | yes                          | no                                |
| `CANCELED`  | no                                | yes                          | no                                |

- **Resolved.** Plan progress (resolved/total) and the "no remaining tasks → plan `COMPLETED`" rollup treat `PROMOTED` exactly as they treated a promotion-`SKIPPED` before it existed — promoting a task never un-finishes its plan.
- **Membership: plans and tasks.** `plan_task_status` is one shared Postgres enum, and `packages/nestjs-repositories-server/src/plan-task-status/plan-task-status.constants.test.ts` asserts `TASK_STATUS === PLAN_STATUS − {QUEUED, SCHEDULED}`. A tasks-only `PROMOTED` would turn that into a two-exception rule and weaken the parity gate, so the value is valid on both. Promoting a _plan_ is not an operation today; the label is permitted, not used.
- **Enum position:** `ADD VALUE 'PROMOTED' AFTER 'PENDING'`, giving `… QUEUED, PENDING, PROMOTED, SKIPPED` — next to the status it was split out of.
- **The `promoted` tag is kept** alongside the status for one release. Readers accept **status or tag** (`status === 'PROMOTED' || tags include 'promoted'`), so rows promoted before the change and rows backfilled by migration render and guard identically. Retire the tag write once a release has shipped with the backfill applied and no reader still needs the fallback; that retirement is its own change.
- **`SKIPPED` keeps its other two meanings:** "won't be worked on", and the reversible orphan soft-close written by tag-action rules (`SOFT_CLOSED_TASK_STATUS`). The soft-close is **not** a promotion and stays `SKIPPED` — `inject-task` revives a task by recognising exactly that value.
- `PROMOTED` says the work moved, not **where**. Today a note on the source task names the new plan.

### From authored to executable

Because a plan is live state, authoring it is the same act as making it runnable. Once a plan has ordered tasks, it can be **queued and executed** by OT Loop (`/ot-loop` interactively, or the server's job), which walks tasks in `sortOrder`, does the work, and narrates progress back into the plan's output stream. Authoring well — clear task boundaries, correct order, precise descriptions — is what makes an autonomous run go smoothly. See [Queue, execute & trace](#queue-execute--trace).

## Connect your editor/agent to OT

Any MCP-capable client can drive OT by registering **one** server: `openthrottle-mcp`. It is the single OT-native (Tier 1) server — everything else in the repo's MCP configs (github, shadcn, nx-mcp, maestro, fetch) is optional and user-provided. Whichever editor you use, the tools and this guide are identical; only the config file differs:

| Editor             | Where its MCP config lives                                   |
| ------------------ | ------------------------------------------------------------ |
| **Cursor**         | `.cursor/mcp.json` (copy from `.cursor/mcp.json`)            |
| **Claude Code**    | `.mcp.json` (committed; already includes `openthrottle-mcp`) |
| **VS Code**        | `.vscode/mcp.json` (register it yourself)                    |
| **Any MCP client** | point it at `bash scripts/run-openthrottle-mcp.sh`           |

**The full registration story is not repeated here.** For config locations, the launcher, editor parity, auth tokens, and secondary-workspace setup, read:

- [mcp-registration.md](./mcp-registration.md) — the canonical, single-source-of-truth registration guide (tiers, config locations, template, editor parity, user-provided servers, smoke-test checklist).
- [mcp-registration.md § Worktrees](./mcp-registration.md#worktrees) — worktree-aware identity and how the launcher resolves a **live** server URL (why you can hit "fetch failed" in a worktree, and how it's avoided).

### The one field that trips people up: author/assignee = GitHub username

Plan/task `author` and `assignee` expect a **GitHub username** (e.g. `visormatt`), never a display name (e.g. `Matt`). When the `GITHUB_USER` environment variable is set, the MCP server uses it automatically for these fields on create/update — so set it once and forget it. Everything else (timestamps, IDs) is handled by the database.

### Is it working?

Before authoring anything, confirm the server is live and reachable with the **`health`** tool — it returns a tiny payload and doesn't depend on the knowledge base being populated:

- **`health`** → expect all checks `ok`. This proves your client reached `openthrottle-mcp` and it reached `openthrottle-server`.

If `health` fails or the OT tools never registered, it's a registration/connectivity problem, not an authoring one — go back to [mcp-registration.md § Smoke-test checklist](./mcp-registration.md#smoke-test-checklist) and [mcp-registration.md § Worktrees](./mcp-registration.md#worktrees). Per the hard rule, **do not** work around it by writing a plan to a Markdown file; fix the connection or report the failure.

## Author plans & tasks via MCP tools

This section is a task-focused summary of the authoring tools. The [`ot-plans` skill](../../.agents/skills/ot-plans/SKILL.md) is the **canonical** reference for the full tool list and traceability rules — this guide aligns with it. Field names below are the GraphQL/MCP names (e.g. `sortOrder`, `projectId`); argument blocks are illustrative, not literal client syntax.

### Create a plan — `create_plan`

Records one plan and returns its `id` (UUID).

- **Required:** `title`, `author` (GitHub username), `category`.
- **Optional:** `description`, `summary`, `status` (defaults to `PENDING`), `assignee` (GitHub username), `project` / `projectId`, `runConfigJson`, `workspacePath`.

```jsonc
create_plan({
  "title": "Add rate limiting to the public API",
  "author": "visormatt",
  "category": "backend",
  "description": "Protect public GraphQL endpoints with a per-IP token bucket…",
  "summary": "Token-bucket rate limiting on public API; config + tests + docs."
})
// → { "plan": { "id": "…uuid…", "status": "PENDING", … } }
```

#### The plan remembers the workspace it was created in

You almost always create a plan from inside the checkout the run belongs to — your editor launched
the MCP server there. OT captures that fact so you don't have to re-supply it: `02. Workspace` on
the plan-detail Configuration tab opens **pre-selected** on that checkout, with the branch
pre-filled from its current branch, instead of defaulting to "Monorepo root (default)".

On **stdio** the folder you are working in is sent as `workspacePath` automatically. You do not
pass it.

**This is not an OpenThrottle-only feature.** The chain is
_folder you created from_ → _your registered checkouts_ → `runConfigJson.workspace.repositoryId`,
and every registered checkout is a first-class citizen of it. A plan written in the OpenThrottle
monorepo links to the OpenThrottle repository; a plan written in some other repo you have registered
links to **that** repository. Nothing about the rule prefers this checkout — the earlier bug that
made it look that way is described below.

> **`project` is not the link.** Setting `project: "native-apps"` labels a plan; it does not
> associate it with a repository. The association lives in `runConfigJson.workspace.repositoryId`
> (plus `checkoutId`), and `workspacePath` is how you get one without hand-writing run config. The
> two fields are unrelated — see [§ When to set `project`/`projectId`](#author-plans--tasks-via-mcp-tools).

**Where the path comes from.** The MCP client spawns `scripts/run-openthrottle-mcp.sh` with the open
workspace as its cwd. That launcher then has to `chdir` into this checkout to resolve the
built MCP bundle — a **runtime** requirement that has nothing to do with where the plan was written.
It therefore reads the caller's cwd _before_ the `chdir` and forwards it as
`OPENTHROTTLE_MCP_WORKSPACE_PATH`. Before that split existed, the server saw only the post-`chdir`
cwd, so a plan authored in any other repo was silently stamped with this checkout — and from inside
this checkout the answer was right by coincidence, which is why it went unnoticed.

**Precedence — first one that answers wins:**

1. A workspace already named in `runConfigJson` (`checkoutId`, `repositoryId` or `workingDirectory`).
2. An explicit `workspacePath` argument on the tool call. Pass `""` to opt out entirely.
3. The workspace captured at stdio startup.
4. Nothing — the plan opens on the monorepo root, exactly as before.

**It is a hint, never an authority.** Resolution happens server-side against **your own** registered
checkouts: the path is realpath-normalized, matched on path-segment boundaries (so
`/Development/openthrottle-worktrees/…` never resolves to the registered `/Development/openthrottle`),
and the **deepest** containing checkout wins — a registered worktree nested inside a registered
primary resolves to the worktree. A relative path, an unregistered directory, or a checkout
belonging to someone else simply seeds nothing.

**It never gates creation.** An unresolvable path is a debug log, not an error — the plan is created
either way.

Two caveats:

- **Cwd capture is stdio-only.** The Nest/HTTP MCP surface runs _inside_ openthrottle-server, where
  `process.cwd()` is the server's own directory. That surface sends no `workspacePath` at all.
- **Set `OPENTHROTTLE_MCP_WORKSPACE_PATH`** when your client launches the MCP server from a fixed
  directory rather than from the workspace you are actually working in. It overrides the captured
  cwd. The registration blocks printed by `pnpm run setup:mcp-instructions` declare it for you, and
  an unexpanded `${...}` placeholder is treated as unset, so a client that does not know the
  variable falls back to the cwd rather than sending the literal.

> **When to set `project`/`projectId`:** set `projectId` to file the plan under a project (a cross-repo initiative); never set the free-text `project` label. To resolve a project by name, call `list_projects` with `name` (a case-insensitive substring), then pass the returned `id` as `projectId` to `create_plan` — or call `add_plan_to_project` for a plan that already exists. `list_projects` lists the projects you starred in the developer app first (`isFavorite: true`), so your usual projects lead the list. `get_project` reads one project by id; `create_project` and `update_project` are in the `admin` toolset, and project names are not unique, so look before you create.

### Create many plans atomically — `create_plans`

Records several plans in one call — the **whole batch commits or rolls back together**. Prefer it over looping `create_plan` when you're seeding related plans.

### Create tasks — `create_task` / `create_tasks`

- **`create_task`** — one task on a plan. **Required:** `planId`, `title`. **Optional:** `description`, `category`, `status`, `requirements`, `summary`, `assignee`, `project`/`projectId`, `sortOrder`, `wave`.
- **`create_tasks`** — many tasks on **one** plan, **atomically** (all or nothing). Prefer this for authoring a plan's task list in a single shot.

`sortOrder` semantics (see [the mental model](#sortorder-is-the-canonical-execution-order)): omit it to auto-append `MAX + 1000`; in a batch, tasks are appended in **array order**, so the array itself is your execution sequence. `wave` semantics (see [the wave mental model](#wave-groups-sortorder-into-a-concurrency-layer--decide-it-while-you-author)): set it per item now, in this same call — a plan with tasks that can genuinely run in parallel should say so here.

```jsonc
create_tasks({
  "planId": "…plan-uuid…",
  "tasks": [
    { "title": "Design the token-bucket limiter", "category": "backend",
      "description": "Decide store (Redis), window, and per-IP key strategy." },
    { "title": "Implement the NestJS guard", "category": "backend",
      "description": "Add a guard that consumes the bucket and sets rate-limit headers." },
    { "title": "Add tests", "category": "backend",
      "description": "Unit + e2e for allow/deny and header correctness." },
    { "title": "Document the limits", "category": "documentation",
      "description": "Note the policy and env knobs in the API docs." }
  ]
})
// → tasks created with sortOrder 1000, 2000, 3000, 4000 in array order
```

#### Asking for a browser check: `ui:` acceptance lines

A UI task that must be checked in a real browser says so with a `requirements` entry that starts with `ui:`, naming the path and what should be there:

```jsonc
{
  "title": "Give the evals runs index the standard chrome",
  "category": "frontend",
  "requirements": [
    "ui: /evals shows the EvalsToolbar",
    "lint, typecheck and test pass",
  ],
}
```

That line is the only trigger. The headless OT Loop job boots the app for the task and signs in, and the worker checks each `ui:` line with a browser tool or `pnpm run ui:verify`. An interactive `/ot-loop` does the same with its own browser. Evidence (screenshots and a report) lands under `.ot-loop/evidence/<taskId>/`, and the draft PR lists it under **Browser verification**. When no browser is available, the task still completes, marked "not browser-verified" for a reviewer to click through, and is never `BLOCKED`. Design: [OT Loop job § 14](../workflows/ot-loop-job.md#14-worker-tools-and-ui-verification).

### Re-sequence — `reorder_plan_tasks` (not delete-and-recreate)

To change execution order, pass the plan id and the task UUIDs in the order you want; OT renumbers them `1000, 2000, …` atomically. **Never** delete and recreate tasks to reorder — you lose their ids, history, and any linked commits.

```jsonc
reorder_plan_tasks({ "planId": "…plan-uuid…", "taskIds": ["…t3…", "…t1…", "…t2…", "…t4…"] })
```

For a single mid-list insert, `update_task` accepts a gap-based `sortOrder` (e.g. `1500` between `1000` and `2000`) without renumbering the rest.

### Move work through its lifecycle — `update_task`

`update_task` takes the **task `id` (UUID), not its title.** Drive the status machine by updating `status`; the same call can edit any field (`description`, `summary`, `assignee`, `sortOrder`, …). You do **not** recreate a task to change its state.

```jsonc
update_task({ "id": "…task-uuid…", "status": "IN_PROGRESS" })
// …do the work, then:
update_task({ "id": "…task-uuid…", "status": "COMPLETED",
              "summary": "Guard consumes Redis bucket; sets X-RateLimit-* headers; e2e green." })
```

Plans have the analogous `update_plan(id, …)`. Reading back: `get_plan(id)`, `get_task(id)`, `get_tasks_by_plan_id(planId)`, and `get_remaining_tasks_for_plan(planId)` — all list tools return tasks in `sortOrder ASC`, `createdAt ASC`.

## Queue, execute & trace

An authored plan is already executable. This section covers how it runs and — just as important — how the resulting git history stays tied back to the plan. Depth on the run loop itself lives in the OT Loop docs; this is the authoring-guide-level view.

### Queue & execute (OT Loop)

OT Loop walks a plan's tasks in `sortOrder`, taking each `PENDING` task to `IN_PROGRESS`, doing the work, validating, and marking it `COMPLETED`. Two entry points:

- **Interactive:** `/ot-loop <plan-uuid>` drives the plan from your editor session.
- **Queue:** enqueue a Run-plan job (BullMQ) — the plan flips to `QUEUED` until a worker picks it up, then `IN_PROGRESS`.

A queued plan runs on **OT Loop**, the headless implementation of the [`ot-loop`](../../skills/ot-loop/SKILL.md) skill's loop: it feeds the chosen driver CLI a standalone prompt built from the task row, routes a model per task, and owns validation itself, configurable per repository in a committed `.openthrottle/ot-loop.json`. A plan's saved tuning is the `run` block of `runConfigJson` (driver, model, effort, worktree and validation settings). See [docs/workflows/ot-loop-job.md](../workflows/ot-loop-job.md) for the job's contract, and don't reproduce it here — author good tasks and let the run loop own execution.

### Narrate progress — `append_plan_output` / `get_plan_output`

A running plan has an **output stream** — an append-only log of what happened, iteration by iteration. Use `append_plan_output(planId, content, iteration?)` to record progress (the OT Loop job does this automatically; you can too when driving a plan by hand) and `get_plan_output(planId)` to read it back for debugging or a status recap. This is narration, **not** the traceability record — commits are.

### Traceability: the two-part contract

Every bit of code that ships for a plan is traceable to it through git, in two distinct steps:

**1. Work commits carry `Plan-Id:` / `Task-Id:` footers.** Each per-task commit on your working branch uses a [conventional commit](../../skills/github-commit/SKILL.md) message with the UUIDs in the footer:

```text
feat(server): add per-IP token-bucket rate-limit guard

Consumes a Redis bucket per client IP and sets X-RateLimit-* headers.

Plan-Id: 1a2b3c4d-…-…
Task-Id: 9f8e7d6c-…-…
```

- Only conventional footers are allowed (`Plan-Id:`, `Task-Id:`, `BREAKING CHANGE:`, `Closes #123`). **Never** add `Co-authored-by` or any attribution line — this is enforced by repo convention ([CLAUDE.md](../../CLAUDE.md)).
- **Do not** record a commit artifact for these intermediate work commits.

**2. The ledger records itself when the PR opens.** There is no post-merge step, and the legacy `link_commit` tool is retired. Pass `headSha` (the branch head you pushed) and `prNumber` to `settle_plan_run` alongside `status: COMPLETED`; the server resolves `owner/repo` from the run's checkout and writes a `git_commit` artifact, a `pull_request` artifact, and their subject rows in one transaction.

```jsonc
// When the PR opens — the same call that settles the run row:
settle_plan_run({ "planRunId": "…run-uuid…",
                  "status": "COMPLETED",
                  "headSha": "…branch-head-sha…",
                  "prNumber": 123 })
```

You record the **branch head**, not a landed squash sha, and that is deliberate: the verifier maps it to its squash commit once the PR merges, and repairs it from the `pull_request` sibling when a rebase leaves the sha unfindable. Waiting for the merge was never required — it just moved the write to a moment when no session exists to make it.

Anything neither path covers — a run that died before opening a PR, a PR opened by hand outside the loop — is adopted by an hourly harvest that reads `Plan-Id:` trailers off the default branch. That is what those footers are for.

**Manual fallback,** for a commit no automated path claimed:

```jsonc
attach_session_subject({ "planId": "…plan-uuid…", "taskId": "…task-uuid…" })
record_artifact({ "type": "git_commit",
                  "payloadJson": "{\"repo\":\"OpenThrottle/monorepo\",\"sha\":\"…sha…\"}",
                  "message": "feat(server): add rate-limit guard (#123)" })
```

The merge-queue caveat still holds where it always did: `gh pr merge --auto` may only _enqueue_ a PR, so do not call it merged, or read a landed sha from it, until `gh pr view <n> --json mergedAt,mergeCommit --jq '{mergedAt, sha: .mergeCommit.oid}'` shows one. It no longer gates ledger recording.

> **Why the split?** Footers give you cheap, per-commit traceability while work is in flight; the ledger artifacts give OT a clean record of exactly one commit per PR. Recording every branch commit would pollute that record — so footers during, one ledger artifact when the PR opens. The footers also double as the harvest's input, which is what makes them worth enforcing.

## End-to-end worked example

One pass through the whole loop, from a rough idea to a linked, shipped commit. Tool calls and outputs are **illustrative** — adapt them to your client and your work.

**0 — The idea.** "Our public GraphQL API has no rate limiting; a single client can hammer it. Add per-IP limits."

**1 — Create the plan.**

```jsonc
create_plan({
  "title": "Add rate limiting to the public API",
  "author": "visormatt",
  "category": "backend",
  "description": "Per-IP token-bucket limiting on public GraphQL endpoints, with config + tests + docs."
})
// → { "plan": { "id": "1a2b3c4d-0000-4000-8000-000000000001", "status": "PENDING" } }
```

**2 — Batch-create the tasks, in execution order.** The array order _is_ the order a plan run will take them.

```jsonc
create_tasks({
  "planId": "1a2b3c4d-0000-4000-8000-000000000001",
  "tasks": [
    { "title": "Design the limiter", "category": "backend",
      "description": "Redis store, window size, per-IP key strategy; write it down in the plan output." },
    { "title": "Implement the NestJS guard", "category": "backend",
      "description": "Guard consumes the bucket; set X-RateLimit-* headers; 429 on exhaustion." },
    { "title": "Tests", "category": "backend",
      "description": "Unit + e2e for allow/deny + header correctness." },
    { "title": "Document the limits", "category": "documentation",
      "description": "Policy + env knobs in the API docs." }
  ]
})
// → 4 tasks at sortOrder 1000/2000/3000/4000
```

**3 — Inspect what you authored.**

```jsonc
get_tasks_by_plan_id({ "planId": "1a2b3c4d-0000-4000-8000-000000000001" })
// → tasks in sortOrder ASC; note the 2nd task's id: 9f8e7d6c-…-…
```

**4 — Start a task.** (By hand or via `/ot-loop <plan-uuid>` — same state transitions either way.)

```jsonc
update_task({ "id": "9f8e7d6c-0000-4000-8000-000000000002", "status": "IN_PROGRESS" })
```

**5 — Do the work and commit with traceability footers.** On your feature branch:

```text
feat(server): add per-IP token-bucket rate-limit guard

Consumes a Redis bucket per client IP and sets X-RateLimit-* headers; 429 on exhaustion.

Plan-Id: 1a2b3c4d-0000-4000-8000-000000000001
Task-Id: 9f8e7d6c-0000-4000-8000-000000000002
```

No commit artifact yet — this is in-flight work. Optionally narrate:

```jsonc
append_plan_output({ "planId": "1a2b3c4d-0000-4000-8000-000000000001",
                     "content": "Guard implemented; headers verified locally.", "iteration": 2 })
```

**6 — Mark the task done** (with a wrap-up `summary`).

```jsonc
update_task({ "id": "9f8e7d6c-0000-4000-8000-000000000002", "status": "COMPLETED",
              "summary": "Redis token-bucket guard; X-RateLimit-* headers; 429 on exhaust; e2e green." })
```

**7 — Open a PR, get it merged.** Repeat steps 4–6 for the remaining tasks.

**8 — Settle the run when the PR opens, and the ledger records itself.** Pass the branch head and the PR number; the server writes the artifacts:

```jsonc
settle_plan_run({ "planRunId": "…run-uuid…",
                  "status": "COMPLETED",
                  "headSha": "abcdef1234567890",
                  "prNumber": 123 })
```

Nothing to do after the merge — the verifier resolves the squash commit itself.

**9 — Close out the plan.** When every task is `COMPLETED`, set the plan to `COMPLETED` and give it a `summary` (next actions / usage notes). Now `get_last_activity` and `get_activity_by_date` show the plan's landed history, and `semantic_search` can surface it for the next person. The idea became rows, the rows became shipped code, and the code points back to the rows.

## See also

| Topic                                              | Reference                                                                                                      |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Canonical tool + traceability reference**        | [`ot-plans` skill](../../.agents/skills/ot-plans/SKILL.md)                                                     |
| **When to use which OT tool**                      | [`skills/ot-plans/SKILL.md`](../../skills/ot-plans/SKILL.md)                                                   |
| **Register the MCP server** (config, launcher)     | [mcp-registration.md](./mcp-registration.md)                                                                   |
| **Worktree-aware identity / live server URL**      | [mcp-registration.md § Worktrees](./mcp-registration.md#worktrees)                                             |
| **First-time onboarding** (mental model, prompts)  | [first-time-onboarding.md](./first-time-onboarding.md)                                                         |
| **Local server + developer app**                   | [run-openthrottle-server-developer.md](./run-openthrottle-server-developer.md)                                 |
| **MCP env, smoke checks, secondary workspace**     | [verification-environment.md](../../packages/openthrottle-mcp/docs/verification-environment.md)                |
| **Service-account tokens & rotation**              | [AUTH.md](../../packages/openthrottle-mcp/docs/AUTH.md)                                                        |
| **Project association** (when to set `projectId`)  | See the “When to set `project`/`projectId`” note above.                                                        |
| **Run loop / queue** (OT Loop)                     | [docs/workflows/ot-loop-job.md](../workflows/ot-loop-job.md), [`ot-loop` skill](../../skills/ot-loop/SKILL.md) |
| **Conventional commits & staging**                 | [`github-commit` skill](../../skills/github-commit/SKILL.md)                                                   |
| **Schema, migrations, `sort_order`, commit links** | [databases/openthrottle/README.md](../../databases/openthrottle/README.md)                                     |
| **`wave` full contract** (why a layer, not a DAG)  | [task-wave-encoding.md](./task-wave-encoding.md)                                                               |
| **Monorepo-wide agent conventions**                | [AGENTS.md § OpenThrottle](../../AGENTS.md), [CLAUDE.md](../../CLAUDE.md)                                      |
