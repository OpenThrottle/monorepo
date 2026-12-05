# @openthrottle/openthrottle-agentic-ui-verify

Headless Playwright Chromium check for a UI: open paths, collect console errors, uncaught
page errors and failed requests, assert expectations, and write `report.json` plus a
full-page PNG per path.

```bash
pnpm exec playwright install chromium   # once
pnpm run ui:verify -- --base-url http://localhost:7460 --path / --expect-testid GlobalNav
```

Run with `--help` for every flag, the env defaults (`OT_LOOP_UI_BASE_URL`,
`OT_LOOP_UI_STORAGE_STATE`, `OT_LOOP_UI_EVIDENCE_DIR`) and the exit codes (0 passed, 1 failed,
2 usage error, 3 Chromium missing). Console errors are reported but do not fail the run.
