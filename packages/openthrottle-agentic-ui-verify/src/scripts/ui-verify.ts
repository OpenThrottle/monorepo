#!/usr/bin/env node
/**
 * @description The `ui:verify` CLI: check a UI in headless Chromium, write a JSON
 * report plus screenshots, print the report on stdout. Exit codes: 0 passed, 1 failed,
 * 2 usage error (including a missing storage-state file), 3 Chromium not installed. Diagnostics go to stderr.
 */
import { HELP_TEXT } from '../data/copy.ts';
import { parseUiVerifyArgs } from '../utils/args.ts';
import { exitCodeForReport } from '../utils/report.ts';
import { runUiVerify } from '../utils/runUiVerify.ts';

const main = async (): Promise<number> => {
  const args = process.argv.slice(2);
  // `pnpm run ui:verify -- --flag` forwards the `--` itself.
  const flags = args[0] === '--' ? args.slice(1) : args;
  const parsed = parseUiVerifyArgs(flags, process.env);

  if (parsed.kind === 'help') {
    process.stdout.write(HELP_TEXT);

    return 0;
  }

  if (parsed.kind === 'error') {
    process.stderr.write(`ui:verify: ${parsed.message}\n\n${HELP_TEXT}`);

    return 2;
  }

  const result = await runUiVerify(parsed.options, process.cwd());

  if (result.kind === 'browser-missing') {
    process.stderr.write(
      `ui:verify: Chromium is not installed. Run: pnpm exec playwright install chromium\n`,
    );

    return 3;
  }

  if (result.kind === 'usage-error') {
    process.stderr.write(`ui:verify: ${result.message}\n`);

    return 2;
  }

  if (result.kind === 'error') {
    process.stderr.write(`ui:verify: ${result.message}\n`);

    return 1;
  }

  process.stdout.write(`${JSON.stringify(result.report, null, 2)}\n`);

  return exitCodeForReport(result.report);
};

process.exitCode = await main();
