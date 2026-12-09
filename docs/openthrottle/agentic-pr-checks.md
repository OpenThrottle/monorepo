# Agentic PR checks — check format, verdict schema and trigger

Status: design (OT plan `01a24a2c`, task 1); the runner (task 2) is built, see § 5. The first three
checks are written and backtested (task 3, § 6); the live week of measurement starts once they merge. Builds on
[webhook-triggered agent jobs](./webhook-triggered-agent-jobs.md) and the
[CI cost model](../monorepo/ci-cost.md).

## Goal

A **check** is a Markdown file that states one rule. For each opted-in pull request, OpenThrottle runs
every applicable check as a headless agent against **the PR diff only**. The agent returns a
structured verdict, and OpenThrottle posts **one GitHub check run per check**, with line annotations
and committable `suggestion` comments. The checks run again on each push.

The first checks are the `AGENTS.md` § Code style › **Honor system** rules (discriminated unions,
`readonly` props, results over throws, sparing optional properties, bucket modules, test naming). No
lint rule catches them today, and the weekly
[`Job_RulesConformance`](../../.agents/prompts/Job_RulesConformance.md) sweep catches them only
after they merge.

## Non-goals (v1)

- **Required checks.** None of them is required. Each starts `advisory` and becomes `blocking` only
  after a week of measured precision (task 3). Making a check required is a separate branch-protection
  decision.
- **Writing to the PR branch.** The runner never commits. Fixes are `suggestion` comments that a human
  commits.
- **Running PR code.** The runner never installs, builds or executes the PR. The agent can read the
  checkout, and that is all it can do.
- **A hosted, multi-tenant service.** The runner works on the owner's own OT host and repositories.

## 1. Check file format

### Location and discovery

| Path                        | Read? | Why                                                                                      |
| --------------------------- | ----- | ---------------------------------------------------------------------------------------- |
| `.agents/checks/*.md`       | yes   | The canonical home. It sits beside `.agents/prompts/` and `.agents/personas/`.           |
| `.continue/checks/*.md`     | yes   | Compatibility: a repository migrating from Continue works without moving its files.      |
| subfolders                  | no    | The folder is flat, like `.agents/prompts/`.                                             |
| `README.md`, `_template.md` | no    | Reserved names. The README documents the folder, and `_template.md` is a starting point. |

- **The slug is the file name without `.md`**, and it must be kebab-case (`readonly-properties.md` →
  `readonly-properties`). The slug is the check's stable identity: the check-run name, the finding
  fingerprint and the precision history are all keyed on it. Renaming the file starts a new check.
- **Two files with the same slug** (one under `.agents/`, one under `.continue/`) are a configuration
  error. The loader reports it and runs neither, so the behaviour never depends on directory order.
- **Checks are read from the PR's base commit, never from its head.** Otherwise a PR could weaken or
  delete the check that judges it. A change to a check therefore takes effect once it merges. A PR
  that edits `.agents/checks/` gets a `neutral` note saying so.

### Continue compatibility

Continue's checks were Markdown files with YAML frontmatter holding a `name` and a `description`,
and the body was the instruction the agent followed against the diff. Continue's hosted runner and
its checks documentation are gone (every `docs.continue.dev/checks` page returns 404 as of
2026-12-09), so this design does not depend on any other Continue key. The contract is:

- `name` + `description` + body is the **compatible core**. A Continue check that uses only those
  three runs unchanged.
- **Unknown frontmatter keys are ignored with a warning, never rejected.** That covers any other keys
  a Continue file carries. The warning appears in the check run's summary, so an author can see that
  a key did nothing.
- Every OT-specific key is **optional and has a safe default**, so a Continue file never needs one.

### Frontmatter

```yaml
---
name: Readonly properties # required. Human title, shown as the check run's title.
description: >- # required. One line: what the check enforces.
  Object type properties are readonly unless genuinely mutable.
paths: # optional. Globs over changed files; default ['**/*'].
  - 'applications/**/*.{ts,tsx}'
  - 'packages/**/*.{ts,tsx}'
ignore: # optional. Globs removed after `paths`; default [].
  - '**/__generated__/**'
mode: advisory # optional. advisory | blocking; default advisory.
model: sonnet # optional. Driver model alias; default from the trigger job.
maxFindings: 10 # optional. 1–25; default 10.
---
```

| Key           | Type                       | Default         | Meaning                                                                                                                                       |
| ------------- | -------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | string, ≤ 80 chars         | — (required)    | Title of the check run.                                                                                                                       |
| `description` | string, ≤ 300 chars        | — (required)    | Shown in the check run's summary, and given to the agent above the body.                                                                      |
| `paths`       | glob[] (picomatch, ≤ 32)   | `['**/*']`      | The check runs only when a changed file matches. It sees only the hunks of matching files.                                                    |
| `ignore`      | glob[] (≤ 32)              | `[]`            | Subtracted from `paths`. Generated output (`**/__generated__/**`, `schema.gql`, lockfiles) is always ignored, even if this key leaves it out. |
| `mode`        | `'advisory' \| 'blocking'` | `'advisory'`    | How a failing verdict maps to a conclusion (§ 2). Promotion to `blocking` is evidence-gated (§ 4).                                            |
| `model`       | `sonnet \| opus \| fable`  | the job's model | Per-check override. Haiku is not accepted (house rule in `CLAUDE.md`).                                                                        |
| `maxFindings` | integer 1–25               | `10`            | The most findings the runner posts. Beyond that, the summary says "N more not shown". The cap stops one noisy check from burying the PR.      |

There is deliberately **no `tools` key** in v1. The tool policy (§ 3, Headless tool policy) is fixed
and read-only, and a check file must not be able to widen it. A narrowing-only `tools` key can come
later if a check needs one.

### Body

The body is the instruction, written as you would explain the rule to a reviewer: what to flag, what
not to flag, and a good/bad example. The runner wraps it in a fixed frame that the author cannot
remove. The frame says:

- the diff (and only the diff) is the subject;
- findings must sit on **added or modified lines** of that diff;
- the agent must end with the verdict block in § 2.

The check author never writes the output format, so every check returns the same shape. Good bodies
are short and cite the normative source (`docs/monorepo/code-style.md#readonly-properties`) rather
than restating it. A check that needs more than about 60 lines is probably two checks.

## 2. Verdict schema

The verdict has two layers. The **agent verdict** is what the model emits. The **check result** is
what the runner derives from the agent verdict plus the diff, and it is the only thing that touches
GitHub. The model never chooses a GitHub conclusion.

### Agent verdict (model output)

The agent's final message ends with exactly one fenced block whose info string is `ot-verdict`. The
runner parses the **last** such block. A missing block, invalid JSON or a schema violation is an
`error` result. The runner does not retry with a "please fix your JSON" turn: a silent retry hides
prompt rot.

```ts
type AgentVerdict = AgentVerdictPass | AgentVerdictFail;

interface AgentVerdictPass {
  readonly findings: readonly []; // empty, so `pass` cannot carry findings
  readonly status: 'pass';
  readonly summary: string; // ≤ 500 chars, why the diff passes
}

interface AgentVerdictFail {
  readonly findings: readonly AgentFinding[]; // ≥ 1
  readonly status: 'fail';
  readonly summary: string; // ≤ 500 chars
}

interface AgentFinding {
  readonly endLine: number | null; // inclusive; null = single line
  readonly line: number; // 1-based, in the PR head version of `path`
  readonly message: string; // ≤ 600 chars, Markdown, says what is wrong and why
  readonly path: string; // repo-relative, as in the diff
  readonly severity: 'error' | 'warning';
  readonly suggestion: string | null; // full replacement text for line..endLine, or null
}
```

A `fail` with zero findings and a `pass` with findings are both schema errors. The union makes them
unrepresentable, and the runner's zod schema mirrors it.

### Runner validation (agent verdict → findings that can be posted)

For each finding, in order:

1. **Path in scope.** `path` must be a changed file that matched the check's `paths`/`ignore`.
   Otherwise the finding is dropped and counted.
2. **Line on the diff.** `line..endLine` must fall entirely inside added or modified lines on the
   RIGHT side of the diff. GitHub accepts review comments only on diff lines, and "only the diff" is
   the contract. A finding that misses the diff is demoted into the check run's summary, not dropped,
   so a real problem one line outside a hunk stays visible.
3. **Suggestion sanity.** A `suggestion` identical to the current lines, or one that spans a demoted
   range, is cleared to `null`.
4. **Cap.** Sort by severity, then path, then line, and keep `maxFindings`.
5. **Fingerprint.** `sha256(slug + path + normalised text of the flagged lines + message)`. Line
   numbers are left out, so an unrelated edit above the finding does not change its identity. The
   fingerprint is used to dedupe comments across pushes (§ 3) and to count precision (§ 4).

If the agent said `fail` but every finding was dropped (none was demoted), the result is a `pass` with
an `invalidFindings` count. That count is a prompt-quality signal, not a PR problem.

### Check result (runner output)

```ts
type CheckResult =
  CheckResultPass | CheckResultFail | CheckResultSkipped | CheckResultError;

interface CheckResultBase {
  readonly headSha: string;
  readonly invalidFindings: number; // dropped in validation steps 1–3
  readonly slug: string;
}

interface CheckResultPass extends CheckResultBase {
  readonly kind: 'pass';
  readonly summary: string;
}

interface CheckResultFail extends CheckResultBase {
  readonly demoted: readonly PostedFinding[]; // shown in the summary only
  readonly findings: readonly PostedFinding[]; // annotated and commented
  readonly kind: 'fail';
  readonly summary: string;
}

interface CheckResultSkipped extends CheckResultBase {
  readonly kind: 'skipped';
  readonly reason:
    'no-matching-files' | 'diff-too-large' | 'draft' | 'check-edited-in-pr';
}

interface CheckResultError extends CheckResultBase {
  readonly kind: 'error';
  readonly reason:
    | 'no-verdict'
    | 'invalid-verdict'
    | 'driver-failed'
    | 'timeout'
    | 'config-error';
  readonly detail: string;
}

interface PostedFinding extends AgentFinding {
  readonly fingerprint: string;
}
```

### Mapping to a GitHub check run

The check run is named **`ot-check/<slug>`**. The name is stable, so branch protection can name it
later. The check's `name` becomes the run's `output.title`.

| Result              | `advisory` conclusion | `blocking` conclusion | Notes                                                                                                                                                     |
| ------------------- | --------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pass`              | `success`             | `success`             |                                                                                                                                                           |
| `fail`, any `error` | `neutral`             | `failure`             | An advisory check never turns the PR red.                                                                                                                 |
| `fail`, warnings    | `neutral`             | `neutral`             | Warnings never block.                                                                                                                                     |
| `skipped`           | `skipped`             | `skipped`             | For `no-matching-files`, post no check run at all, so a PR is not padded with dozens of grey rows.                                                        |
| `error`             | `neutral`             | `failure`             | A blocking check **fails closed** ([ci-cost checklist](../monorepo/ci-cost.md#checklist-before-you-add-a-workflow-or-job): a skip must never look green). |

Each finding is posted twice, for two different jobs:

- **As a check-run annotation** (`annotation_level`: `error` → `failure`, `warning` → `warning`). It
  shows inline in "Files changed" and in the Checks tab. The API takes at most 50 annotations per
  request; the cap of 25 stays under that.
- **As a PR review comment**, only when `suggestion` is non-null. A ` ```suggestion ` block is
  the only GitHub surface with a **Commit suggestion** button, and check-run annotations cannot carry
  one. All of a check's comments go in **one review** (`event: COMMENT`, never `REQUEST_CHANGES`),
  whose body links to the check run.

## 3. Trigger and execution

### Decision: an OT webhook-triggered job, opted in per PR by a label

| Option                                      | Runner cost                                     | Model cost / secrets                                                                                                                                                                                                                                            | Verdict                                      |
| ------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| A. New GitHub Actions job                   | Free only while the repo is public (ci-cost §1) | A model API key as an Actions secret, so per-token billing instead of the owner's subscription. Forks get no secrets, and `pull_request_target` with PR content in the prompt is the classic exfiltration path. Every push costs a run, even with a label gate. | Rejected for v1                              |
| **B. OT webhook trigger (`github` preset)** | **$0 CI minutes**; runs on the OT host          | Uses the driver the host already runs `Job_*` on. No new CI secret. HMAC, dedupe, rate caps, coalesce and redaction already exist.                                                                                                                              | **Chosen**                                   |
| C. Scheduled `Job_*` sweep over open PRs    | $0                                              | Same as B                                                                                                                                                                                                                                                       | Too slow for "re-run on push"; fallback only |

**Option B touches no workflow**, so `continuous-integration.yml` and the CI cost baseline are
unchanged. Nothing in this design is a required job. If the repository's GitHub webhook is not
configured, the checks never run, and nothing is left hanging as "Expected — waiting for status",
because no check run is required.

### Opt-in

- **The label `ot-checks` on a PR** is the opt-in. Without it, nothing runs and nothing is posted.
- **Webhook filters** (AND, from the existing filter set, which has no regex):
  1. `header:x-github-event` `equals` `pull_request`
  2. `action` `in` `[labeled, synchronize, ready_for_review, reopened]`
  3. `pull_request.draft` `equals` `false` (drafts are skipped, matching CI's `build`)
  4. `pull_request.state` `equals` `open`
- The filter set cannot test "the labels array contains `ot-checks`". So the runner's **first step**
  asks the GitHub API whether the label is present at `pull_request.head.sha` and exits without
  posting if it is not. A `labeled` delivery for some other label is cheap: one API call and no agent
  run.
- **Re-run on push** comes from `synchronize`. A **coalesce window of 5 minutes** (leading edge,
  already built) turns a burst of pushes into one run. Check runs attach to a head SHA, so a new push
  starts from clean rows, and GitHub marks review comments on changed lines outdated by itself. The
  runner skips posting a review comment whose fingerprint already has an unresolved comment on the PR,
  so an unchanged finding is not re-posted on every push.
- **Manual re-run:** remove and re-add the label. (A `check_run.rerequested` delivery can come later;
  it needs a GitHub App, not a repository webhook.)

### Execution, per opted-in delivery

1. **Resolve.** Fetch the PR's base and head SHAs and its diff from the API. Load the checks from the
   **base** commit (§ 1).
2. **Budget gate.** If the diff has more than 2,000 changed lines (excluding always-ignored generated
   paths), every check is `skipped: diff-too-large`. That bounds the cost of a single delivery. At
   most **8 checks** run per delivery. Past that is a config error, so adding checks is a visible cost
   decision.
3. **Select.** For each check, filter the diff to its `paths`/`ignore`. An empty slice means
   `no-matching-files`, and no row is posted.
4. **Mark in progress.** Create the `ot-check/<slug>` check run as `in_progress`, so a slow agent shows
   as running rather than absent.
5. **Run.** Start one driver invocation per check, in parallel up to the job's `max_in_flight`. Each
   runs in a disposable **worktree at the head SHA** (fetched, never installed or built), so the agent
   can read the surrounding code a hunk needs. The prompt is: frame + check body + the check's diff
   slice, wrapped as untrusted data exactly as
   [webhook payload values are](./webhook-triggered-agent-jobs.md#prompt-templating) (redact, defang,
   nonce tag). PR text is attacker-controlled on a public repo.
6. **Validate and post** (§ 2), then complete the check run, then post at most one review per check.
7. **Record** each `CheckResult` (with fingerprints) on the job run in OT. That record is the dataset
   for § 4.

**Recommendation for task 2:** steps 1–4, 6 and 7 are deterministic code: a small package, invoked as
the job's run, that calls the driver once per check. Only step 5 is the agent. An LLM orchestrating
GitHub API calls and JSON validation would be slower, costlier and less reliable than the code
version, and the precision numbers in § 4 must not depend on it.

### Headless tool policy: drop, don't approve

Following Continue's `cn -p` model (headless runs exclude every tool that would need approval instead
of approving everything), each check run gets:

- **Allowed:** read-only file tools only: `Read`, `Grep`, `Glob` (or the driver's equivalents). The
  agent can read the head checkout. It cannot write, run commands, reach the network or call MCP.
- **Not passed:** no `--permission-mode acceptEdits`, no `allowedCommands`, no MCP pre-approval. With
  `-p` and nobody to approve, every other tool call is denied, and the denial is recorded in the
  transcript.
- **Repository agent config isolated** (`DriverInvocationConfig.repoAgentConfig` isolated). The
  checkout is PR head content, so its hooks, MCP servers and settings must not load. A driver without
  `DriverCapabilities.isolatesRepoAgentConfig` is **refused** for checks rather than run, the same
  fail-closed trust gate plan runs use ([agent-config-trust.md](../monorepo/agent-config-trust.md)).
- **Timeout:** 5 minutes per check, then `error: timeout`.

## 4. Promotion: advisory → blocking

A check moves to `mode: blocking` only through a reviewed PR to its file, and only with numbers. Task
3 records the following per check for at least **one week and at least 20 posted findings**:

- **Precision** = true positives / posted findings. A finding counts as a **true positive** when a
  later push on the same PR changes the flagged lines (including by committing the suggestion). It
  counts as a **false positive** when its review comment is resolved with the lines unchanged, or gets
  a 👎 reaction. Findings still open when the PR merges are counted separately, as ignored, and never
  as true positives.
- **Error rate** = `error` results / runs. A check that cannot reliably produce a verdict cannot block.

The proposed bar is **precision ≥ 0.9 and error rate ≤ 0.05**. Only then should the
`ot-check/<slug>` name be added as a required check. A required check must report on every PR, so it
also needs the always-report wiring from the ci-cost checklist. That is a later decision, outside this
plan.

## 5. The runner as built (task 2)

The runner is the package [`@openthrottle/openthrottle-agentic-pr-checks`](../../packages/openthrottle-agentic-pr-checks/README.md)
and its CLI, `pnpm run pr-checks -- --repo <owner>/<name> --pr <n>`. Steps 1–4, 6 and 7 of § 3 are
deterministic code (`runPrChecks`, every side effect behind an injected port); step 5 is one
`runAgentPrompt` call per check. `--dry-run` runs the agents and prints what it would post.

### Read-only tool access in the drivers

`DriverInvocationConfig.toolAccess: 'read-only'` is a new driver posture, gated by a new
`DriverCapabilities.readOnlyTools`. Claude emits `--permission-prompts none --tools Read,Grep,Glob` in
place of `--permission-mode acceptEdits` (verified against Claude Code 2.1.332: a write attempt
leaves no file). Every other driver reports `false`, so the engine refuses a read-only run on it, and
the combination with `allowedCommands` is refused too. Each check run is read-only **and**
agent-config isolated with no MCP servers, so only claude can run checks today.

### Where this differs from §§ 2–3

- **Check runs need a GitHub App.** GitHub lets only an App installation token create check runs; a
  personal or OAuth token gets `403`. The runner therefore has two reporters: `--report check-runs`
  (the design, for an App token) and `--report statuses`, which posts a commit status per check under
  the same `ot-check/<slug>` context. A status has no annotations or summary, so with it every
  finding (not only those with a suggestion) becomes a review comment, and an advisory `neutral`
  maps to a green status whose description gives the finding count.
- **"Unresolved" dedupe is "current".** Thread resolution is GraphQL-only, so the runner skips a
  finding whose fingerprint marker is on a review comment GitHub still places on a line (not
  outdated). A resolved-but-current thread is therefore not re-posted either, which is the
  conservative side.
- **`check-edited-in-pr`.** A check file the PR adds is posted `skipped`, since the base commit has no
  version to run. A check the PR edits runs from the base commit, with a note in its summary.
- **The diff is defanged and nonce-wrapped but not credential-redacted**: the redactor lives in the
  server app, which a package cannot import.
- **Recording.** The run report (every `CheckResult` with fingerprints, the conclusion and any
  failed GitHub write) is the CLI's JSON stdout, which the job run's output keeps.

### Wiring the webhook trigger

No server change is needed. Create a scheduled agent job (schedule disabled) whose prompt runs the
CLI, with `allowed_commands` set to `pnpm run pr-checks *`, and give it a `github` webhook trigger
with the filters and the 5-minute coalesce window in § 3. The prompt passes
`{{payload.repository.full_name}}` and `{{payload.number}}` as `--repo` and `--pr`; the CLI accepts
only `<owner>/<name>` and a positive integer, so a crafted payload cannot inject a flag. The token
reaches the job's child through `OPENTHROTTLE_AGENT_ENV_PASSTHROUGH=GITHUB_TOKEN`. The job's agent
only launches the runner; the checks' own agents are the read-only runs above.

## 6. The first checks and their measurement (task 3)

### The checks

Three of the `AGENTS.md` honor-system rules, all `advisory`, all scoped to `applications/`,
`packages/` and `tools/` TypeScript with tests, `.d.ts`, TypeORM entities (`*.entity.ts`) and
GraphQL classes (`*.input.ts`, `*.object.ts`) ignored:

| Check                                                                  | Flags                                                                                                     | Suggestion             |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------- |
| [`readonly-properties`](../../.agents/checks/readonly-properties.md)   | an added interface / object-type property without `readonly` that nothing mutates                         | the line + readonly    |
| [`optional-properties`](../../.agents/checks/optional-properties.md)   | an added `prop?: T` **only when the agent can name the bug a forgotten value causes**                     | `prop: T \| undefined` |
| [`discriminated-unions`](../../.agents/checks/discriminated-unions.md) | an added type with a discriminant-like field and optional fields whose presence depends on it (≤ 5 shown) | none (multi-line)      |

These three were picked because a reviewer can judge each finding from the diff alone, which is what
makes precision measurable. The other honor-system rules are left out for now: "results over
throws" needs the caller's context, and bucket modules and test naming are about file layout, which
a line finding fits poorly. `optional-properties` and `discriminated-unions` are written to stay
quiet unless the agent can state the concrete impossible state or bug, because a check that flags
every `className?` would be ignored within a day.

### Backtest before merge

A check is read from the PR's base commit, so these files cannot run on a live PR until they are on
`main`. To measure them earlier, the CLI takes `--checks-dir <path>` (only with `--dry-run`): it
loads checks from a local folder and runs on a closed, draft or unlabelled PR, posting nothing.

```bash
GITHUB_TOKEN=$(gh auth token) pnpm run pr-checks -- --repo OpenThrottle/monorepo --pr <n> \
  --dry-run --checks-dir .agents/checks
```

Backtest of 2026-12-09, `claude` driver at its default model, on eleven merged PRs that each change under 2,000 lines (#1002, #1017, #1023, #1026, #1032, #1046,
#1048, #1050, #1051, #1055, #1060; #1051 ran twice, before and after a fix), 36 check runs in total. Each finding was judged by hand against the rule
text and the PR head:

| Check                  | Runs | Errors | Findings | Judged correct | Notes                                                                                                                             |
| ---------------------- | ---- | ------ | -------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `readonly-properties`  | 12   | 0      | 9        | 9              | #1032 ×6 and #1023 ×1 on a `TypedDocumentNode` variables literal, #1026 ×2 on `className?`. All nine are still unfixed on `main`. |
| `optional-properties`  | 12   | 1      | 0        | —              | The error was a YAML mistake in the first draft of the file (`: ` inside `description`), fixed before the second batch.           |
| `discriminated-unions` | 12   | 0      | 0        | —              |                                                                                                                                   |

What this shows, and what it does not:

- **`readonly-properties` precision looks high (9/9), but it is nitpicky.** Six of its nine findings
  sit on one GraphQL variables literal. Whether reviewers act on them is the open question, and
  "acted on" is what § 4 counts; none of the nine was acted on in the original review.
- **The other two never fired, so their precision is unmeasured.** Their summaries named the
  optional properties they saw and why each was exempt (presentational `className`/`children`,
  optional external contracts), which is the intended quiet behaviour. A rough grep of the diffs found
  no obvious miss, but recall is untested; the live week should note any violation a human reviewer
  or `Job_RulesConformance` catches that a check passed.
- One suggestion (#1023) rewrote a one-line literal as seven lines and made only the flagged
  property readonly. It is valid TypeScript but not what a reviewer would write.

### The live week

1. Merge the checks. From the merge date, add the `ot-checks` label to every non-draft PR that
   touches TypeScript for at least seven days, and keep going until each check has 20 posted
   findings (§ 4).
2. Run with `--report statuses` until a GitHub App token is available; every finding is then a
   review comment, which is also what the precision count reads.
3. For each posted finding record: PR, check, fingerprint, and the outcome from § 4 (lines changed
   on a later push = true positive; resolved unchanged or 👎 = false positive; open at merge =
   ignored). Record runs that end in `error` separately.
4. Record the tally per check on the OT plan (`01a24a2c`), not in this file. Only a check that
   clears precision ≥ 0.9 and error rate ≤ 0.05 gets a PR proposing `mode: blocking`.

## Task map

1. This design (task 1): `docs/openthrottle/agentic-pr-checks.md`, `.agents/checks/README.md`.
2. Runner (task 2, built, § 5): checks loader + frontmatter zod schema, `AgentVerdict`/`CheckResult`
   schemas, diff slicing and line validation, the driver invocation with the read-only policy,
   check-run (or status) and review posting, the webhook job wiring, and the JSON run report.
3. First checks + measurement (task 3, § 6): three honor-system checks in `.agents/checks/` and a
   backtest on merged PRs (done); the `ot-checks` label on real PRs for a week, with precision
   recorded per § 4 (after merge).
