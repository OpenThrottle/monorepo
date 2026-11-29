/**
 * @description Renders the screenshots and clips of upcoming posts:
 * `pnpm run social:media-render -- --plan <id> [--days 14] [--dry-run]
 * [--developer-port 7180] [--server-port 7181]`. Stands up the demo stack (reseeded demo
 * database, production builds of the developer app and the server) only when something needs
 * rendering, writes assets to `~/.openthrottle/social-media/<specHash>.<ext>`, and records each on
 * its task's payload. It never changes a task's status.
 * Exit codes: 0 all current or rendered (or nothing to do), 1 a render or scan failed or a service
 * was unreachable, 2 configuration is missing.
 */
import {
  computeMediaSpecHash,
  createOtClient,
  EXIT_CODES,
  expandHomePath,
  loadSocialConfig,
  readMediaAssetFile,
  redactSecrets,
  runGit,
  SOCIAL_MEDIA_DIR,
} from '@openthrottle/openthrottle-social';

import { captureTake } from '../runner/captureTake.ts';
import { parseMediaRenderArgs } from '../runner/parseMediaRenderArgs.ts';
import { runMediaRender } from '../runner/runMediaRender.ts';
import { startDemoStack } from '../runner/startDemoStack.ts';

const argv = process.argv.slice(2);
const config = await loadSocialConfig(argv, process.env);
const args = parseMediaRenderArgs(argv);
const repoRoot = await runGit(['rev-parse', '--show-toplevel'], process.cwd());

if (!config.ok) {
  console.error(`media-render: ${config.error}`);
  process.exit(EXIT_CODES.config);
}

if (!args.ok) {
  console.error(`media-render: ${args.error}`);
  process.exit(EXIT_CODES.config);
}

if (!repoRoot.ok) {
  console.error(`media-render: not in a git checkout: ${repoRoot.error}`);
  process.exit(EXIT_CODES.config);
}

const { dryRun, otToken, otUrl, planId } = config.value;
const root = repoRoot.value;
let running: { readonly stop: () => Promise<void> } | undefined;

// A signal from the job runner must not leave the servers behind.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void (running?.stop() ?? Promise.resolve()).finally(() => {
      process.exit(EXIT_CODES.failed);
    });
  });
}

const result = await runMediaRender({
  capture: (spec, options) => {
    return captureTake(spec, options);
  },
  computeSpecHash: (spec) => {
    return computeMediaSpecHash({ git: runGit, repoRoot: root, spec });
  },
  days: args.value.days,
  displayDir: SOCIAL_MEDIA_DIR,
  dryRun,
  now: () => new Date(),
  ot: createOtClient({ fetch, token: otToken, url: otUrl }),
  outDir: expandHomePath(SOCIAL_MEDIA_DIR),
  planId,
  readFile: readMediaAssetFile,
  redact: (text) => redactSecrets(text, [otToken]),
  say: (line) => {
    console.log(line);
  },
  startStack: async () => {
    const started = await startDemoStack({
      developerPort: args.value.developerPort,
      repoRoot: root,
      serverPort: args.value.serverPort,
    });

    if (!started.ok) {
      return {
        error: `${started.error.kind}: ${started.error.message}`,
        ok: false,
      };
    }

    running = started.value;

    return started;
  },
});

process.exit(result.exitCode);
