#!/usr/bin/env node
/**
 * @description The `pr-checks` CLI: run the agentic PR checks on one pull request and print the run
 * report as JSON. Diagnostics go to stderr. Exit codes: 0 done, 1 runner failure, 2 usage error.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import { HELP_TEXT } from '../data/copy.ts';
import type { PrChecksLogger } from '../types/ports.ts';
import { parsePrChecksArgs } from '../utils/args.ts';
import {
  createDryRunReporter,
  withDryRunReviews,
  withLocalChecks,
} from '../utils/dry-run.ts';
import {
  createCheckRunReporter,
  createGitHubRestClient,
  createStatusReporter,
} from '../utils/github-rest.ts';
import {
  createDriverCheckAgent,
  createGitCheckout,
} from '../utils/node-adapters.ts';
import { runPrChecks } from '../utils/runPrChecks.ts';

const logger: PrChecksLogger = {
  info: (message) => {
    process.stderr.write(`pr-checks: ${message}\n`);
  },
  warn: (message) => {
    process.stderr.write(`pr-checks: warning: ${message}\n`);
  },
};

const readLocalChecks = async (
  directory: string,
): Promise<
  readonly { readonly content: string; readonly fileName: string }[]
> => {
  const entries = await readdir(directory, { withFileTypes: true });

  return Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map(async (entry) => {
        return {
          content: await readFile(join(directory, entry.name), 'utf8'),
          fileName: entry.name,
        };
      }),
  );
};

const main = async (): Promise<number> => {
  const parsed = parsePrChecksArgs(
    process.argv.slice(2),
    process.env,
    process.cwd(),
  );

  if (parsed.kind === 'help') {
    process.stdout.write(HELP_TEXT);

    return 0;
  }

  if (parsed.kind === 'error') {
    process.stderr.write(`pr-checks: ${parsed.message}\n\n${HELP_TEXT}`);

    return 2;
  }

  const { options } = parsed;
  const rest = {
    apiUrl: process.env.GITHUB_API_URL,
    fetch: globalThis.fetch,
    owner: options.owner,
    pullNumber: options.pullNumber,
    repo: options.repo,
    token: options.token,
  };
  const remoteGitHub = createGitHubRestClient(rest);
  const { checksDir } = options;
  const github = checksDir
    ? withLocalChecks(remoteGitHub, await readLocalChecks(checksDir))
    : remoteGitHub;
  const isCheckRuns = options.reporter === 'check-runs';
  const reporter = isCheckRuns
    ? createCheckRunReporter(rest)
    : createStatusReporter(rest);
  const controller = new AbortController();

  process.once('SIGTERM', () => {
    controller.abort();
  });

  const report = await runPrChecks(
    {
      agent: createDriverCheckAgent({
        defaultModel: options.model,
        driverId: options.driverId,
      }),
      checkout: createGitCheckout(options),
      github: options.dryRun ? withDryRunReviews(github, logger) : github,
      logger,
      reporter: options.dryRun
        ? createDryRunReporter(logger, reporter.annotates)
        : reporter,
    },
    { concurrency: options.concurrency, signal: controller.signal },
  );

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

  return 0;
};

try {
  process.exitCode = await main();
} catch (error) {
  process.stderr.write(`pr-checks: ${toErrorMessage(error)}\n`);
  process.exitCode = 1;
}
