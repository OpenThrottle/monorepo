# OpenThrottle documentation

Start here to navigate the docs. New to the repo? Follow **Getting started** top to
bottom, then dip into **Usage & reference** as needed.

## Getting started

Three docs, in this order — each has one job, and they do not repeat each other.

1. **[local-quickstart.md](./openthrottle/local-quickstart.md)** — the fresh-clone path: env → migrate → bootstrap tokens → server → verified MCP. Do this once per machine.
2. **[first-time-onboarding.md](./openthrottle/first-time-onboarding.md)** — the mental model plus a copy-paste prompt sequence for your first end-to-end workflow.
3. **[run-openthrottle-server-developer.md](./openthrottle/run-openthrottle-server-developer.md)** — the daily native run loop: ports, env files, Nx targets, native vs Compose.

Along the way:

- [mcp-registration.md](./openthrottle/mcp-registration.md) — register `openthrottle-mcp` in Cursor / Claude Code / other MCP hosts.
- [authoring-plans-via-mcp.md](./openthrottle/authoring-plans-via-mcp.md) — create and manage plans/tasks from your editor via MCP.
- [monorepo/Ollama.md](./monorepo/Ollama.md) — embeddings for `semantic_search`, on Ollama (no cloud API) or OpenAI.

## What OpenThrottle is

- [@openthrottle/openthrottle-product](../packages/openthrottle-product/README.md) — product overview: the positioning canon and the typed feature registry every public surface is built from.
- [monorepo-architecture.md](./openthrottle/monorepo-architecture.md) — how the apps and packages fit together (diagrams).
- [../databases/openthrottle/README.md](../databases/openthrottle/README.md) — Postgres schema, migrations, embeddings, imports.

## Usage & reference

- **Local services:** [monorepo/local-services-and-ports.md](./monorepo/local-services-and-ports.md), [Docker_Compose.md](./Docker_Compose.md)
- **Worktrees:** [monorepo/worktree-port-allocation.md](./monorepo/worktree-port-allocation.md)
- **Running and scheduling plans:** [openthrottle/running-and-scheduling-plans.md](./openthrottle/running-and-scheduling-plans.md)
- **Nx:** [monorepo/NX.md](./monorepo/NX.md), [monorepo/nx-graph.md](./monorepo/nx-graph.md) — the one graph doc, [monorepo/NX/tags.md](./monorepo/NX/tags.md)
- **Generators:** [tools/templates/](./tools/templates/AGENT_USAGE.md) — scaffold routes, components, packages, services.
- **Skills:** [Skills.md](./Skills.md) — the agent-skills policy and `ot-skill-sync`.
- **Embeddings / Ollama:** [monorepo/Ollama.md](./monorepo/Ollama.md)
- **Scheduled agent jobs:** [openthrottle/scheduled-agent-jobs-usage.md](./openthrottle/scheduled-agent-jobs-usage.md)
- **Agentic CLI chat backends:** [openthrottle/agentic-cli-chat-backends.md](./openthrottle/agentic-cli-chat-backends.md), [openthrottle/agentic-cli-backend-compatibility-guide.md](./openthrottle/agentic-cli-backend-compatibility-guide.md)
- **Server auth:** [openthrottle/openthrottle-server-auth.md](./openthrottle/openthrottle-server-auth.md), [nestjs/wiring-auth-rbac.md](./nestjs/wiring-auth-rbac.md)
- **Node runtime:** [openthrottle/node-runtime.md](./openthrottle/node-runtime.md) — which Node each way of running OT uses (desktop app, MCP, plugin hooks, server from source, Docker, your repos' worktrees), and what happens when it doesn't fit.
- **Plan-run worktrees:** [openthrottle/plan-run-worktrees.md](./openthrottle/plan-run-worktrees.md) — the git worktree OpenThrottle creates for every programmatic plan run, and how the run binds to it.
- **Per-task model attribution:** [openthrottle/per-task-model-attribution.md](./openthrottle/per-task-model-attribution.md) — how a model that varies per task reaches the work ledger, and why the session rotates rather than the task row gaining a column.
- **Per-task model routing:** [openthrottle/per-task-model-routing.md](./openthrottle/per-task-model-routing.md) — which model a task gets, the measured reach of routing on `tasks.category`, and why the fallback is the cheap tier.
- **`ot-loop` CI gate:** [openthrottle/ot-loop-ci-gate.md](./openthrottle/ot-loop-ci-gate.md) — which CI signal the loop must see before it settles `COMPLETED` and tears down its worktree, and why waiting costs about twelve seconds on a draft PR.
- **Task wave encoding:** [openthrottle/task-wave-encoding.md](./openthrottle/task-wave-encoding.md) — how a plan says two tasks may run at once, why it is a nullable `wave` integer rather than a dependency graph, and why an unpopulated plan stays sequential.
- **Lane-parallelism feasibility audit:** [openthrottle/lane-parallelism-feasibility-audit.md](./openthrottle/lane-parallelism-feasibility-audit.md) — how much real cross-task concurrency historical plans show, the pre-registered go/no-go threshold, and why the answer is NO.
- **Recurring agent jobs:** [monorepo/recurring-agent-jobs.md](./monorepo/recurring-agent-jobs.md) — the ten read-only `Job_*` audit prompts in `.agents/prompts/` and the two ways to invoke them.
- **Agentic PR checks:** [openthrottle/agentic-pr-checks.md](./openthrottle/agentic-pr-checks.md) — the `.agents/checks/*.md` format (Continue-compatible), the verdict schema, and the label-gated webhook trigger that posts one GitHub check run per check.
- **Driver stream contracts:** [openthrottle/antigravity-stream-json-schema.md](./openthrottle/antigravity-stream-json-schema.md) — the headless stream-JSON each CLI emits, as probed.
- **Workspace folder picker:** [openthrottle/workspace-native-folder-picker.md](./openthrottle/workspace-native-folder-picker.md) — when the server may open a native OS folder dialog, and the per-OS commands behind it.
- **Developer Vite devtools:** [monorepo/openthrottle-developer-vite-devtools.md](./monorepo/openthrottle-developer-vite-devtools.md) — the diagnostics, bundle analyzer, and host/port levers in the developer app's Vite config.
- **Repo tooling:** [monorepo/Tooling.md](./monorepo/Tooling.md) — SWC TypeScript execution, Python apps, and gcloud CLI auth.

## Contributor reference

- **Docs contract:** [../CONTRIBUTING.md#documentation](../CONTRIBUTING.md#documentation) — what a doc in `docs/` is for, and the `audit:docs-index` reachability gate.
- **Folders & conventions:** the `ot-folders` skill (`.agents/skills/ot-folders/SKILL.md`) — where code goes, what it is named, what shape it must have, and how to prove it; [MONOREPO.md § Naming Conventions](../MONOREPO.md#naming-conventions)
- **CI quality gates:** [monorepo/CI-quality-gates.md](./monorepo/CI-quality-gates.md)
- **Releases:** [monorepo/releases.md](./monorepo/releases.md) — SemVer for the applications and the product from PR titles: the release PR, tags, image versions, rollback.
- **Attribution guards:** [monorepo/attribution-guard-layers.md](./monorepo/attribution-guard-layers.md) — the four layers enforcing `AGENTS.md` § No agent attribution, and why the two local-and-rewritable ones strip while the two published ones refuse.
- **Dead-code (Knip):** [monorepo/Knip.md](./monorepo/Knip.md)
- **Source-first packages:** [monorepo/source-first-packages-and-strip-only.md](./monorepo/source-first-packages-and-strip-only.md) — why a package whose `exports` name `./src/` cannot use parameter properties, enums, decorators or namespaces, and how `erasableSyntaxOnly` and ESLint enforce it.
- **Component shape:** [monorepo/component-primitive-shape.md](./monorepo/component-primitive-shape.md)
- **Route shape:** [monorepo/route-primitive-shape.md](./monorepo/route-primitive-shape.md) — the enforceable standard every `app/routes/*.tsx` module follows.
- **Test coverage:** [monorepo/test-coverage-audit.md](./monorepo/test-coverage-audit.md) — which source files must ship a co-located spec, and what "tested" means.
- **Forms:** [monorepo/Forms.md](./monorepo/Forms.md) — the Formik + Yup + loader/action pattern every React Router form follows.
- **Vitest pool (developer app):** [reliability/developer-vitest-pool.md](./reliability/developer-vitest-pool.md) — why the heaviest jsdom suite in CI is bounded the way it is.
- **URL-first UI state:** [monorepo/url-first-ui-state.md](./monorepo/url-first-ui-state.md)
- **Testing:** [testing/snapshot-replacement-patterns.md](./testing/snapshot-replacement-patterns.md)
- **PWA:** [monorepo/PWA.md](./monorepo/PWA.md) — the manifest + service-worker wiring every React Router app ships.
- **Marketing / video:** [marketing/README.md](./marketing/README.md) — the @OpenThrottleAI "0–60" format and the screencast production pipeline.
- **UI tokens:** [openthrottle/styles.md](./openthrottle/styles.md) — Tailwind entry, theme tokens, and the brand palette

## Agents in other repositories

How OpenThrottle reaches a repository that is not this monorepo — the two halves reach opposite conclusions, so read them together.

- [monorepo/foreign-workspace-skill-injection.md](./monorepo/foreign-workspace-skill-injection.md) — skills must be materialized into the target repo, and the per-CLI matrix that forces it.
- [monorepo/child-repo-hook-overlay.md](./monorepo/child-repo-hook-overlay.md) — hooks never are: every supported CLI takes out-of-repo hook config.
- [monorepo/agent-config-parity.md](./monorepo/agent-config-parity.md) — one source (`.agents/agent-config.json`) for every agent CLI's MCP servers and permission policy, its per-tool mapping and the gaps.
- [monorepo/agent-cli-hook-capability-matrix.md](./monorepo/agent-cli-hook-capability-matrix.md) — per-CLI hook and plugin capabilities, measured by running the binaries.
- [monorepo/child-repo-hook-telemetry-contract.md](./monorepo/child-repo-hook-telemetry-contract.md) — what a hook may do and report when it runs outside this repo.

## See also (repo root)

- [../README.md](../README.md) — project front door
- [../CONTRIBUTING.md](../CONTRIBUTING.md) — how to contribute
- [../MONOREPO.md](../MONOREPO.md) — monorepo structure and conventions
- [../AGENTS.md](../AGENTS.md) — agent and automation guidelines
