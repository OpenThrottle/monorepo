import { UI_VERIFY_ENV_KEYS } from './contract.ts';

/**
 * @description The `--help` text. Kept as data so the usage spec asserts the same
 * constant the CLI prints.
 */
export const HELP_TEXT = `ui:verify - check a UI in headless Chromium and write a JSON report.

Usage:
  pnpm run ui:verify -- --base-url <url> --path <path> [--path <path> ...] [options]

Options:
  --base-url <url>         Origin to test (env ${UI_VERIFY_ENV_KEYS.BASE_URL}). Required.
  --storage-state <file>   Playwright storageState to load (env ${UI_VERIFY_ENV_KEYS.STORAGE_STATE}).
                           A missing file is an error. This command never signs in.
  --path <p>               Path to open; repeatable, at least one.
  --expect-testid <id>     Require a visible data-testid on every path; repeatable.
  --expect-role <role[:name]>
                           Require a visible ARIA role (optionally with an accessible name)
                           on every path; repeatable.
  --expect-text <text>     Require visible text on every path; repeatable.
  --viewport <name>        desktop (1280x800, default) or mobile (375x812, touch).
  --color-scheme <scheme>  light or dark (default: the browser's).
  --out <dir>              Evidence directory (env ${UI_VERIFY_ENV_KEYS.EVIDENCE_DIR},
                           default .ot-loop/evidence/manual/).
  --timeout <ms>           Per-navigation timeout (default 30000).
  --allow-redirect         Accept a path that lands on a different pathname. Without it a
                           redirect (e.g. to a sign-in page) fails the path.
  --help                   Show this text.

Output:
  One full-page PNG per path plus report.json in the evidence directory. The same
  JSON is printed to stdout; diagnostics go to stderr.

Exit codes:
  0  every path passed
  1  a failed expectation, an uncaught page error, a navigation failure, or a redirect
     away from the requested path
  2  usage error
  3  Chromium is not installed (run: pnpm exec playwright install chromium)

Console errors alone do NOT fail the run: they are listed in the report so you can
judge them. Failed requests and 5xx responses are reported the same way.
`;
