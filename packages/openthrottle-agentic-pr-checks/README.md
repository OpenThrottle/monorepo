# @openthrottle/openthrottle-agentic-pr-checks

Agentic PR checks: each Markdown file in `.agents/checks/` (or Continue's `.continue/checks/`) is one
rule. For an opted-in pull request, the runner runs every applicable check as a headless agent on an
OT driver against the PR diff only, with read-only tools, and posts one `ot-check/<slug>` row per
check with line annotations and committable suggestions.

Design of record: [docs/openthrottle/agentic-pr-checks.md](../../docs/openthrottle/agentic-pr-checks.md).
Writing a check: [.agents/checks/README.md](../../.agents/checks/README.md).

## Usage

```bash
GITHUB_TOKEN=… pnpm run pr-checks -- --repo OpenThrottle/monorepo --pr 1234 --dry-run
```

The PR must be open, not a draft, and carry the `ot-checks` label; otherwise the runner exits
without posting. `--dry-run` runs the agents and prints what it would post; with `--checks-dir <path>` it also reads
checks from a local folder and skips the open/labelled gate, for backtesting a check on past PRs. `--help` lists every
flag. The run report is JSON on stdout.

- `--report check-runs` (default) posts GitHub check runs with annotations. GitHub only lets a
  **GitHub App installation token** create check runs.
- `--report statuses` posts commit statuses instead, which any token with `repo:status` can write.
  A status has no annotations, so every finding becomes a review comment.

## Programmatic use

```ts
import { runPrChecks } from '@openthrottle/openthrottle-agentic-pr-checks';

const report = await runPrChecks(deps, { concurrency: 3, signal });
```

`deps` are the injected ports (`PrChecksDeps`): GitHub reads and review posting, a check reporter,
the head checkout and the agent. `createGitHubRestClient`, `createCheckRunReporter`,
`createStatusReporter`, `createGitCheckout` and `createDriverCheckAgent` are the real ones.

## Development

```bash
pnpm nx run @openthrottle/openthrottle-agentic-pr-checks:test
pnpm nx run @openthrottle/openthrottle-agentic-pr-checks:lint
pnpm nx run @openthrottle/openthrottle-agentic-pr-checks:typecheck
```
