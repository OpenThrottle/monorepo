# @openthrottle/openthrottle-agentic-pr-checks — agent notes

The agentic PR check runner (OT plan `01a24a2c`): loads check files from a PR's base commit, runs one
read-only headless agent per check against the PR diff, validates the verdict against the diff, and
posts one `ot-check/<slug>` row per check plus at most one review of suggestions per check. Design of
record: [docs/openthrottle/agentic-pr-checks.md](../../docs/openthrottle/agentic-pr-checks.md).

## Layout

- [src/utils/runPrChecks.ts](src/utils/runPrChecks.ts) — the deterministic orchestrator. Every side effect is a port in [src/types/ports.ts](src/types/ports.ts).
- [src/utils/check-file.ts](src/utils/check-file.ts) — check file parsing (zod) and `loadChecks` (duplicate slugs, the 8-check cap).
- [src/utils/diff.ts](src/utils/diff.ts) — unified-diff parser, slicing by `paths`/`ignore`, the numbered rendering the prompt uses.
- [src/utils/verdict.ts](src/utils/verdict.ts) + [src/utils/check-result.ts](src/utils/check-result.ts) — the agent verdict schema, then validation against the diff (drop, demote, cap, fingerprint).
- [src/utils/github-output.ts](src/utils/github-output.ts) — conclusions, the row's summary and annotations, review comment bodies.
- [src/utils/github-rest.ts](src/utils/github-rest.ts), [src/utils/node-adapters.ts](src/utils/node-adapters.ts) — the real ports (REST via `fetch`; git worktree; `runAgentPrompt`).
- [src/scripts/pr-checks.ts](src/scripts/pr-checks.ts) — the CLI (`pnpm run pr-checks`). Only file with side effects.
- [src/data/copy.ts](src/data/copy.ts) — the prompt frame and every posted string; [src/data/limits.ts](src/data/limits.ts) — caps and names.

## Invariants & gotchas

- **The model never picks a GitHub conclusion.** `conclusionFor` maps the validated result and the check's `mode`; an advisory check is never `failure`.
- **Read-only, isolated, or refused.** `createDriverCheckAgent` passes `toolAccess: 'read-only'` and an isolated `repoAgentConfig` with no MCP servers. A driver without `readOnlyTools` + `isolatesRepoAgentConfig` (only claude has both today) throws `DriverCapabilityError`, recorded as `driver-failed`. Never add `allowedCommands` here: the drivers package refuses the combination.
- **The diff is defanged** (U+2060 after `$`, `@`, `<` and a leading `/`), so the agent may echo the character; `check-result.ts` strips it from paths, messages and suggestions. Credential redaction is not applied to the diff (the webhook renderer's version lives in the server app, which a package cannot import).
- **Checks come from the base sha**, never the head. A check file the PR adds is posted `skipped: check-edited-in-pr`; one it edits runs from base with a note. The one exception is `--checks-dir` (`withLocalChecks`), which the CLI accepts only with `--dry-run`, so it can never post.
- **Line numbers come from the diff, not the model.** A finding off the added lines is demoted to the summary, never annotated or commented.
- Git calls run with `core.hooksPath=/dev/null`: the worktree holds PR head content.
- Comment dedupe looks for the hidden fingerprint marker on a _current_ (not outdated) comment; it does not read thread resolution, which needs GraphQL.

## Pointers

- [README.md](README.md) — usage.
- [../AGENTS.md](../AGENTS.md) — parent-tier conventions.
