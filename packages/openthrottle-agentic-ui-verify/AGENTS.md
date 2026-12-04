# @openthrottle/openthrottle-agentic-ui-verify — agent notes

The `ui:verify` CLI: headless Playwright Chromium opens URLs, collects console errors,
uncaught page errors and failed requests, checks expectations and writes a JSON report
plus full-page PNGs. Design of record: `docs/workflows/ot-loop-job.md` § 14. It is the
universal fallback any headless OT Loop worker (or a person) runs as a shell command.

## Layout

- [src/scripts/ui-verify.ts](src/scripts/ui-verify.ts) — the CLI (root script `pnpm run ui:verify -- <flags>`). Only file with side effects.
- [src/utils/args.ts](src/utils/args.ts) — pure `parseUiVerifyArgs` (discriminated result), env defaults.
- [src/utils/report.ts](src/utils/report.ts) — report types, pass computation, exit code, and `parseUiVerifyReport` (the defensive `report.json` parser the loop reuses).
- [src/utils/ensureOtLoopGitignore.ts](src/utils/ensureOtLoopGitignore.ts) — writes a self-ignoring `.ot-loop/.gitignore` when the out dir is under `.ot-loop/`.
- [src/utils/screenshot.ts](src/utils/screenshot.ts) — screenshot file naming.
- [src/utils/runUiVerify.ts](src/utils/runUiVerify.ts) — the thin Playwright runner.
- [src/data/copy.ts](src/data/copy.ts) — `--help` text.

## Invariants & gotchas

- The barrel stays free of `playwright`. It also owns the `.ot-loop` dir name, its gitignore body and the evidence prefix (`data/contract.ts`), which the loop imports.
- Must stay free of OpenThrottle app code: foreign repos run it. It never signs in; it only loads a `storageState` file.
- Exit codes: 0 passed, 1 failed expectation / uncaught page error / navigation failure, 2 usage error, 3 Chromium missing. Console errors alone never fail a run.
- Stdout carries only the JSON report; diagnostics go to stderr. Screenshot paths in the report are relative to the cwd.
- The integration test (`runUiVerify.integration.test.ts`) skips when Chromium is not installed (`pnpm exec playwright install chromium`).
- `pnpm run ui:verify -- …` forwards the literal `--`; the CLI strips it.

## Pointers

- [README.md](README.md) — usage.
- [../AGENTS.md](../AGENTS.md) — parent-tier conventions.
