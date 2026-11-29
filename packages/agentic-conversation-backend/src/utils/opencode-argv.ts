/**
 * Builds the `opencode` argument array. Every value — including the user prompt
 * and persona — is a discrete array element, never interpolated into a string,
 * so shell metacharacters can never escape (the adapter spawns without a shell).
 * The flag set is the one verified in
 * docs/openthrottle/opencode-stream-json-schema.md §1.
 */

import { opencodeVariant } from '@openthrottle/openthrottle-drivers';

import type { ConversationReasoningEffort } from '../types/conversation-backend.ts';

/**
 * @description Env var holding an absolute path to the opencode binary; overrides PATH lookup.
 */
export const OPENCODE_BIN_ENV = `OPENTHROTTLE_OPENCODE_BIN`;

/**
 * @description Default binary name, resolved off PATH when the env override is unset.
 */
export const OPENCODE_DEFAULT_BIN = `opencode`;

/**
 * @description Inputs for one streamed opencode turn.
 */
export interface OpencodeArgvOptions {
  /**
   * When true, emit `--auto` (blanket auto-approve of all permissions not
   * explicitly denied) — the opencode analog of claude's
   * `--permission-mode bypassPermissions`, used only for the `fullAccess`
   * posture. Scoped/default postures are expressed in the temp config's
   * `permission` slice (see mcp-config.ts), not here.
   */
  readonly auto?: boolean;
  /** Workspace directory; passed as `--dir` (and used as the spawn cwd). */
  readonly cwd: string;
  /**
   * Absolute paths of attached images, emitted as one `--file <path>` each
   * (opencode's repeatable attachment flag), before the `--` marker.
   */
  readonly filePaths?: readonly string[];
  /** Model as `provider/model`; omitted when undefined so opencode uses its default. */
  readonly model?: string;
  /**
   * The fully-composed prompt (persona prefix already applied by the caller —
   * opencode has no system-prompt flag).
   */
  readonly prompt: string;
  /**
   * Composer reasoning effort, mapped to opencode's `--variant` (provider-
   * specific model variant / reasoning effort). Uses the token set opencode
   * documents (`minimal`/`high`/`max`) plus the OpenAI-style middle levels:
   * `low`→`low`, `medium`→`medium`, `high`/`extraHigh`→`high`,
   * `max`/`ultra`→`max`. Omitted ⇒ no flag (the model's default variant).
   */
  readonly reasoning?: ConversationReasoningEffort;
  /**
   * Session id to resume (`-s`); omitted on the first turn so opencode mints a
   * new session (its id is surfaced in the stream, not supplied by us).
   */
  readonly sessionId?: string;
}

/**
 * @description Assemble the argv for a headless single-turn JSON-streamed run. `--format
 * json` emits the raw NDJSON event stream; the prompt is always the final
 * element, after a `--` end-of-options marker (a persona prefix can start with
 * `---` frontmatter, which yargs would otherwise treat as an option).
 */
export function buildOpencodeArgv(options: OpencodeArgvOptions): string[] {
  const argv = ['run'];

  if (options.auto === true) {
    argv.push('--auto');
  }

  argv.push('--format', 'json', '--dir', options.cwd);

  if (options.sessionId !== undefined && options.sessionId !== '') {
    argv.push('-s', options.sessionId);
  }

  if (options.model !== undefined && options.model !== '') {
    argv.push('-m', options.model);
  }

  const modelVariant = opencodeVariant(options.reasoning);
  if (modelVariant !== undefined) {
    argv.push('--variant', modelVariant);
  }

  for (const filePath of options.filePaths ?? []) {
    argv.push('--file', filePath);
  }

  argv.push('--', options.prompt);

  return argv;
}
