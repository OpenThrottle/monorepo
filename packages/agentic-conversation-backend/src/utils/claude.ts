/**
 * The claude (Claude Code) CLI backend: spawns `claude` (arg array, never a
 * shell), parses its NDJSON stdout into {@link ConversationStreamChunk}s, and
 * terminates on the `result` event or process exit. Cancellation + timeouts are
 * managed explicitly with a SIGTERM→SIGKILL escalation (shared teardown). The
 * child receives a scrubbed environment — its host login but none of the
 * server's secrets.
 *
 * Multi-turn context is owned by claude: one OT conversation ↔ one session id
 * (a UUID we mint and persist), created with `--session-id` on the first turn
 * and resumed with `--resume` thereafter. We send only the latest user message,
 * never replayed history. Persona is a first-class `--append-system-prompt`, so
 * — unlike cursor — nothing is prefixed into the prompt or written to the
 * checkout. See docs/openthrottle/claude-stream-json-schema.md.
 */

import { spawn } from 'node:child_process';

import { claudeDriver } from '@openthrottle/openthrottle-drivers';

import type {
  ConversationBackend,
  ConversationBackendRun,
  ConversationStreamChunk,
} from '../types/conversation-backend.ts';
import { CONVERSATION_STREAM_CHUNK_KINDS } from '../types/conversation-backend.ts';
import type { StagedTurnAttachments } from './attachments.ts';
import { stageTurnAttachments, withAttachments } from './attachments.ts';
import {
  buildClaudeArgv,
  CLAUDE_BIN_ENV,
  CLAUDE_DEFAULT_BIN,
} from './claude-argv.ts';
import {
  CLAUDE_CONFIG_DIR_KEY,
  resolveClaudeConfigDirOverride,
} from './claude-config-dir.ts';
import { mapClaudeEvent, readClaudeContextTokens } from './claude-events.ts';
import {
  resolveAgentTimeouts,
  terminateChild,
} from './cursor-agent-teardown.ts';
import { describeExit } from './describeExit.ts';
import { withFileMentions } from './file-mentions.ts';
import { pickChatHostEnv } from './host-env.ts';
import { withKeepalive } from './keepalive.ts';
import { NdjsonBuffer } from './NdjsonBuffer.ts';

/**
 * @description Resolve the binary: explicit env override, else `claude` off PATH.
 */
function resolveClaudeBin(env: NodeJS.ProcessEnv = process.env): string {
  const override = env[CLAUDE_BIN_ENV]?.trim();
  return override !== undefined && override !== ''
    ? override
    : CLAUDE_DEFAULT_BIN;
}

/**
 * @description Build a minimal allowlisted environment for the spawned child. `extra` (the
 * run's `mcpEnv` — OT MCP token + API URLs) is merged on top: the host env stays
 * allowlisted, and only the explicit server-provided keys are admitted, so the
 * MCP server the child spawns can authenticate and reach the OT API.
 */
function buildScrubbedEnv(
  env: NodeJS.ProcessEnv = process.env,
  extra?: Readonly<Record<string, string>>,
): NodeJS.ProcessEnv {
  return pickChatHostEnv(env, claudeDriver.hostEnv, extra);
}

/**
 * @description The latest user message in the run. Persona is injected via
 * `--append-system-prompt` (argv), not the prompt, so no prefixing here.
 */
function latestUserMessage(run: ConversationBackendRun): string {
  let latest = '';
  for (const message of run.messages) {
    if (message.role === 'user') {
      latest = message.content;
    }
  }
  return latest;
}

/**
 * @description Parse one NDJSON line, tolerating non-JSON lines (`undefined`).
 */
function parseLine(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}

/**
 * @description The terminal chunk with `metadata.contextTokens` set to the last main-thread
 * model call's context occupancy, when one was seen. Unchanged otherwise.
 */
function withContextTokens(
  terminal: ConversationStreamChunk,
  contextTokens: number | undefined,
): ConversationStreamChunk {
  if (contextTokens === undefined) {
    return terminal;
  }

  return { ...terminal, metadata: { ...terminal.metadata, contextTokens } };
}

/**
 * @description Reduce a `usage_limit` chunk's metadata to the `{ rateLimitType, resetsAt }`
 * payload carried on the terminal chunk.
 */
function toUsageLimit(
  metadata: ConversationStreamChunk['metadata'],
): Record<string, unknown> {
  return {
    rateLimitType: metadata?.rateLimitType ?? null,
    resetsAt: metadata?.resetsAt ?? null,
  };
}

/**
 * @description The terminal chunk, with `metadata.usageLimit` replaced by the details from
 * the last `usage_limit` chunk when the turn ended in a limit. A 429 `result`
 * carries no reset time, so this is how `resetsAt` survives to the terminal. A
 * limit is either the result's own `usageLimit` marker, or an earlier
 * `usage_limit` chunk followed by any terminal error.
 */
function withRememberedUsageLimit(
  terminal: ConversationStreamChunk,
  remembered: ConversationStreamChunk['metadata'] | null,
): ConversationStreamChunk {
  if (remembered === null) {
    return terminal;
  }

  const limited =
    terminal.metadata?.usageLimit !== undefined ||
    (terminal.error !== null && terminal.error !== undefined);

  if (!limited) {
    return terminal;
  }

  return {
    ...terminal,
    metadata: {
      ...terminal.metadata,
      usageLimit: toUsageLimit(remembered),
    },
  };
}

async function* streamClaude(
  run: ConversationBackendRun,
): AsyncGenerator<ConversationStreamChunk> {
  if (run.cwd === undefined || run.cwd === '') {
    throw new Error('The claude backend requires a cwd.');
  }

  if (run.sessionId === undefined || run.sessionId === '') {
    throw new Error('The claude backend requires a sessionId.');
  }

  // Grant only this turn's own files: hardlink them into a private per-turn
  // directory and pass that (not the shared attachments root) to `--add-dir`.
  const stage = await stageTurnAttachments(run.attachments);
  if (!stage.ok) {
    yield {
      delta: '',
      done: true,
      error: stage.error,
      kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
    };
    return;
  }

  const staged = stage.staged;
  try {
    yield* streamClaudeChild({
      cwd: run.cwd,
      run,
      sessionId: run.sessionId,
      staged,
    });
  } finally {
    // Runs on success, error, abort, and consumer `return()`.
    await staged?.cleanup();
  }
}

interface StreamClaudeChildOptions {
  readonly cwd: string;
  readonly run: ConversationBackendRun;
  readonly sessionId: string;
  readonly staged: StagedTurnAttachments | undefined;
}

async function* streamClaudeChild(
  options: StreamClaudeChildOptions,
): AsyncGenerator<ConversationStreamChunk> {
  const { cwd, run, sessionId, staged } = options;
  const claudeConfigDir = resolveClaudeConfigDirOverride();
  const configDirEnv: Record<string, string> = {};
  if (claudeConfigDir !== undefined) {
    configDirEnv[CLAUDE_CONFIG_DIR_KEY] = claudeConfigDir;
  }

  // Abort + timeouts are managed explicitly (not via the spawn `signal` option)
  // so teardown escalates SIGTERM→SIGKILL rather than a single signal. stdin is
  // ignored: claude otherwise waits on stdin and can error "Input must be
  // provided" when neither a prompt arg nor stdin is present.
  const child = spawn(
    resolveClaudeBin(),
    buildClaudeArgv({
      additionalDirectories: run.additionalDirectories,
      attachmentDirectories: staged === undefined ? [] : [staged.dir],
      mcpServers: run.mcpServers,
      model: run.model,
      permissionMode: run.permissionMode,
      prompt: withAttachments(
        withFileMentions(latestUserMessage(run), run.fileMentions),
        staged?.attachments,
      ),
      reasoning: run.reasoning,
      resume: run.resumeSession === true,
      sessionId,
      systemPrompt: run.systemPrompt,
    }),
    {
      cwd,
      env: buildScrubbedEnv(process.env, {
        ...run.mcpEnv,
        // When set, isolate this headless turn onto a plugin-free config dir so
        // it skips the host user's plugin SessionStart hooks entirely. Merged
        // via `extra` so it overrides any inherited CLAUDE_CONFIG_DIR.
        ...(claudeConfigDir !== undefined
          ? { [CLAUDE_CONFIG_DIR_KEY]: claudeConfigDir }
          : {}),
      }),
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  const timeouts = resolveAgentTimeouts();
  let terminationReason: string | null = null;
  const terminate = (reason: string): void => {
    if (terminationReason === null) {
      terminationReason = reason;
    }
    terminateChild(child, timeouts.graceMs);
  };

  let idleTimer: NodeJS.Timeout | null = null;
  const resetIdle = (): void => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
    }
    idleTimer = setTimeout(() => terminate('idle timeout'), timeouts.idleMs);
    idleTimer.unref();
  };
  const wallTimer = setTimeout(
    () => terminate('wall-clock timeout'),
    timeouts.wallClockMs,
  );

  wallTimer.unref();
  const onAbort = (): void => {
    return terminate('cancelled');
  };

  run.signal?.addEventListener('abort', onAbort, { once: true });
  if (run.signal?.aborted === true) {
    terminate('cancelled');
  }

  let stderr = '';
  child.stderr?.on('data', (data: Buffer) => {
    stderr += data.toString('utf8');
  });
  const closed = new Promise<{ code: number | null; error: Error | null }>(
    (resolve) => {
      child.on('close', (code) => resolve({ code, error: null }));
      child.on('error', (error: Error) => resolve({ code: null, error }));
    },
  );

  const buffer = new NdjsonBuffer();
  let sawTerminal = false;
  let lastUsageLimit: ConversationStreamChunk['metadata'] | null = null;
  let lastContextTokens: number | undefined;
  const emit = function* (
    lines: readonly string[],
  ): Generator<ConversationStreamChunk> {
    for (const event of lines.map(parseLine)) {
      lastContextTokens = readClaudeContextTokens(event) ?? lastContextTokens;

      for (const chunk of mapClaudeEvent(event)) {
        if (chunk.kind === CONVERSATION_STREAM_CHUNK_KINDS.usageLimit) {
          lastUsageLimit = chunk.metadata ?? null;
        }
        if (chunk.done) {
          sawTerminal = true;
          yield withContextTokens(
            withRememberedUsageLimit(chunk, lastUsageLimit),
            lastContextTokens,
          );
        } else {
          yield chunk;
        }
      }
    }
  };

  try {
    resetIdle();
    if (child.stdout !== null) {
      for await (const data of child.stdout) {
        resetIdle();
        // A stdout read that maps to no chunk (startup hooks, allowed/warning
        // rate-limit events, a partial line) still resets the child's idle timer above, so
        // surface it as a keepalive to keep the server backstop in lockstep.
        yield* withKeepalive(emit(buffer.push(data)));
      }

      yield* emit(buffer.flush());
    }

    const { code, error } = await closed;
    if (!sawTerminal) {
      const failed =
        terminationReason !== null ||
        error !== null ||
        (code !== null && code !== 0);
      const message =
        terminationReason ?? describeExit('claude', { code, error, stderr });
      yield {
        delta: '',
        done: true,
        error: failed ? message : null,
        kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
      };
    }
  } finally {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
    }
    clearTimeout(wallTimer);
    run.signal?.removeEventListener('abort', onAbort);
    terminateChild(child, timeouts.graceMs);
  }
}

/**
 * @description Backend for the claude (Claude Code) CLI.
 *
 * @public
 */
export const claudeConversationBackend: ConversationBackend = {
  stream: streamClaude,
};
