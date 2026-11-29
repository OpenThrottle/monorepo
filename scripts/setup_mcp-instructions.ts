#!/usr/bin/env tsx

/**
 * Print copy-paste instructions for registering the OpenThrottle MCP server
 * GLOBALLY (user scope) in both Claude Code and Cursor.
 *
 * Run from anywhere in the checkout:
 *
 *     pnpm run setup:mcp-instructions
 *     # or directly:
 *     tsx scripts/setup_mcp-instructions.ts
 *
 * For each client we first check whether the `openthrottle-mcp` node is already
 * registered (Claude Code: `~/.claude.json` user scope; Cursor: `~/.cursor/mcp.json`).
 * If present, that client is reported as ✓ already installed instead of printing
 * its install block. We only look for OUR node — other MCP servers in those
 * files are outside our context and left untouched.
 *
 * It emits, per client that still needs setup:
 *   - Claude Code: a `claude mcp add-json ... --scope user` command.
 *   - Cursor: a `~/.cursor/mcp.json` JSON object.
 *
 * The launcher path is resolved to the absolute path of this checkout on the
 * current machine. Neither client config carries an `env` block — the launcher
 * (`scripts/run-openthrottle-mcp.sh`) resolves its own environment.
 *
 * Single source of truth: both blocks derive from the same `command` and `args`
 * below. Only the shape differs per client — Claude Code takes a `description`,
 * Cursor keys the entry by server name.
 *
 * Pure stdout, no side effects: it never edits ~/.cursor/mcp.json and never
 * runs the `claude mcp add-json` command itself.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import chalk from 'chalk';

import { scriptArgs } from './utils/args.ts';
import { SYMBOLS } from './utils/logger.ts';

const SERVER_NAME = 'openthrottle-mcp';
const DESCRIPTION = `OpenThrottle (OT) plans knowledge base (Postgres + GraphQL). Plans, tasks, notes, commit links, activity, output stream, semantic search, health.`;

/**
 * @description Resolve the repo root absolutely. Prefer git; fall back to this file's own
 * location so it still works outside a git checkout.
 */
const resolveRoot = (): string => {
  try {
    return execSync('git rev-parse --show-toplevel', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return resolve(dirname(fileURLToPath(import.meta.url)), '..');
  }
};

/**
 * @description Where each client stores its (user-scope) MCP registrations. We only ever
 * read these to look for OUR node — never write them.
 */
const clientConfigPaths = {
  claude: join(homedir(), '.claude.json'),
  cursor: join(homedir(), '.cursor', 'mcp.json'),
} as const;

/** @description The install state we resolve per client before rendering. */
interface InstallStatus {
  claude: boolean;
  cursor: boolean;
}

/**
 * @description Return true when `openthrottle-mcp` is already registered in the given client
 * config file. Any read/parse failure (missing file, malformed JSON) is treated
 * as "not installed" — the caller then prints the install block. Other MCP
 * servers in the file are ignored; we only test for our own node.
 */
const isServerInstalled = (configPath: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(readFileSync(configPath, 'utf8'));
    const isObject = typeof parsed === 'object' && parsed !== null;
    const servers = isObject ? Reflect.get(parsed, 'mcpServers') : undefined;
    return Boolean(
      typeof servers === 'object' && servers !== null && SERVER_NAME in servers,
    );
  } catch {
    return false;
  }
};

/** @description Resolve install state for every client from its on-disk config. */
const detectInstallStatus = (): InstallStatus => {
  return {
    claude: isServerInstalled(clientConfigPaths.claude),
    cursor: isServerInstalled(clientConfigPaths.cursor),
  };
};

interface Payloads {
  /** The full `claude mcp add-json ... --scope user '<json>'` command line. */
  claudeCommand: string;
  /** The parsed object embedded in the Claude `add-json` command. */
  claudeConfig: {
    args: string[];
    command: string;
    description: string;
  };
  /** The parsed ~/.cursor/mcp.json object. */
  cursorConfig: {
    mcpServers: Record<string, { args: string[]; command: string }>;
  };
  /** The absolute launcher path both clients invoke. */
  launcher: string;
}

/**
 * @description Build the exact payloads both clients expect from the shared definition.
 * Kept separate from rendering so the payloads can be asserted on directly in
 * tests without parsing colorized output.
 */
const buildPayloads = (root: string): Payloads => {
  const launcher = `${root}/scripts/run-openthrottle-mcp.sh`;

  // Claude Code: a single-line JSON argument to `claude mcp add-json`.
  const claudeConfig = {
    args: [launcher],
    command: 'bash',
    description: DESCRIPTION,
  };

  const claudeCommand = `claude mcp add-json ${SERVER_NAME} --scope user '${JSON.stringify(claudeConfig)}'`;

  // Cursor: the ~/.cursor/mcp.json object.
  const cursorConfig = {
    mcpServers: {
      [SERVER_NAME]: {
        args: [launcher],
        command: 'bash',
      },
    },
  };

  return { claudeCommand, claudeConfig, cursorConfig, launcher };
};

/**
 * @description Render the human-facing, colorized instructions for a resolved repo root.
 * Each client whose config already contains the `openthrottle-mcp` node is
 * reported as complete; only clients that still need setup print their install
 * block. Pass `status` explicitly in tests; it defaults to on-disk detection.
 */
const renderInstructions = (
  root: string,
  status: InstallStatus = detectInstallStatus(),
): string => {
  const { launcher, claudeCommand, cursorConfig } = buildPayloads(root);

  const args = scriptArgs();
  const cursorJson = JSON.stringify(cursorConfig, null, 2);
  const showInstructions = args.includes('--show');

  const rule = chalk.dim('─'.repeat(72));
  const fileCursor = chalk.blueBright.bold('~/.cursor/mcp.json');
  const mcpName = chalk.blueBright.bold('OpenThrottle MCP');

  const heading = (label: string): string => {
    return `${chalk.bold.red(`▶ ${label}`)}`;
  };
  const done = (label: string): string => {
    return `${chalk.bold.green(`${SYMBOLS.success} ${label}`)} ${chalk.dim('— already installed, nothing to do.')}`;
  };

  const claudeSetup = [
    heading('Claude Code'),
    chalk.dim(
      `Install it globally for all your Claude Code instances by running:`,
    ),
    claudeCommand,
  ];
  const isClaudeDone = status.claude && !showInstructions;
  const claudeBlock = isClaudeDone ? [done('Claude Code')] : claudeSetup;

  const cursorSetup = [
    heading('Cursor'),
    chalk.dim(
      `Install it globally across all Cursor instances by adding this to ${fileCursor}:`,
    ),
    cursorJson,
  ];
  const isCursorDone = status.cursor && !showInstructions;
  const cursorBlock = isCursorDone ? [done('Cursor')] : cursorSetup;

  const doneIntro = chalk.dim(
    `The ${mcpName} is already set up in every client. 🎉`,
  );
  const setupIntro = chalk.dim(
    `Installing the ${mcpName} globally looks a bit different in each client. Take a look at the instructions below for each client that still needs setup.`,
  );
  const isAllDone = status.claude && status.cursor && !showInstructions;
  const intro = isAllDone ? doneIntro : setupIntro;

  const reshowHint = chalk.dim(
    `To show the instructions again, run: ${chalk.bold.blue(`pnpm run setup:mcp-instructions --show`)}`,
  );
  const outro = showInstructions ? chalk.dim(``) : reshowHint;

  return [
    ``,
    intro,
    ...claudeBlock,
    ...cursorBlock,
    rule,
    chalk.dim(
      `Launcher resolved to: ${chalk.underline(launcher)} \nThe launcher resolves its own environment — ${chalk.bold.inverse(' copy the block verbatim ')}.`,
    ),
    outro,
  ].join('\n\n');
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolveRoot();
  const instructions = renderInstructions(root);

  process.stdout.write(`${instructions}\n`);
}

export {
  buildPayloads,
  clientConfigPaths,
  detectInstallStatus,
  isServerInstalled,
  renderInstructions,
};
export type { InstallStatus, Payloads };
