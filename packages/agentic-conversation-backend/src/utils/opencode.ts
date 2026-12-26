/**
 * The opencode CLI backend: spawns `opencode run --format json` (arg array,
 * never a shell), parses its NDJSON stdout into {@link ConversationStreamChunk}s,
 * and terminates on **process exit** (opencode emits no discrete result event —
 * see docs/openthrottle/opencode-stream-json-schema.md §7). Cancellation +
 * timeouts are managed explicitly with a SIGTERM→SIGKILL escalation (shared
 * teardown). The child receives a scrubbed environment — its host opencode
 * credentials (under HOME) but none of the server's secrets.
 *
 * Multi-turn context is owned by opencode: one OT conversation ↔ one session id.
 * Unlike cursor (pre-minted) or claude (a UUID we mint), opencode mints the id
 * on the first `run` (no `-s`) and echoes it in the stream; the adapter surfaces
 * it via a `kind:'session'` chunk and the resume id is passed as `sessionId` on
 * later turns. We send only the latest user message, never replayed history.
 * Persona has no first-class flag, so it is injected as a prompt prefix.
 */

import { spawn } from 'node:child_process';

import {
  detectOpencodeMajorVersion,
  opencodeDriver,
} from '@openthrottle/openthrottle-drivers';

import type {
  ConversationBackend,
  ConversationBackendRun,
  ConversationStreamChunk,
} from '../types/conversation-backend.ts';
import {
  CONVERSATION_PERMISSION_MODES,
  CONVERSATION_STREAM_CHUNK_KINDS,
} from '../types/conversation-backend.ts';
import { attachmentPaths } from './attachments.ts';
import { warnUnsupportedAdditionalDirectories } from './capabilities.ts';
import { createOpencodeEventMapper } from './createOpencodeEventMapper.ts';
import {
  resolveAgentTimeouts,
  terminateChild,
} from './cursor-agent-teardown.ts';
import { describeExit } from './describeExit.ts';
import { withFileMentions } from './file-mentions.ts';
import { pickChatHostEnv } from './host-env.ts';
import { withKeepalive } from './keepalive.ts';
import { NdjsonBuffer } from './NdjsonBuffer.ts';
import {
  buildOpencodeArgv,
  OPENCODE_BIN_ENV,
  OPENCODE_DEFAULT_BIN,
} from './opencode-argv.ts';
import type { OpencodeMcpConfigFile } from './opencode-mcp-config.ts';
import {
  LOCAL_ENDPOINT_PROVIDER_ID,
  writeOpencodeMcpConfig,
} from './opencode-mcp-config.ts';

/**
 * @description Resolve the binary: explicit env override, else `opencode` off PATH.
 */
function resolveOpencodeBin(env: NodeJS.ProcessEnv = process.env): string {
  const override = env[OPENCODE_BIN_ENV]?.trim();
  if (override !== undefined && override !== '') {
    return override;
  }

  return OPENCODE_DEFAULT_BIN;
}

/**
 * @description Build a minimal allowlisted environment for the spawned child. `extra` (the
 * run's `mcpEnv` — OT MCP token + API URLs — plus `OPENCODE_CONFIG`) is merged
 * on top: the host env stays allowlisted, and only the explicit server-provided
 * keys are admitted.
 */
function buildScrubbedEnv(
  env: NodeJS.ProcessEnv = process.env,
  extra?: Readonly<Record<string, string>>,
): NodeJS.ProcessEnv {
  return pickChatHostEnv(env, opencodeDriver.hostEnv, extra);
}

/**
 * @description Latest user message in the run, persona-prefixed when a system prompt is set
 * (opencode has no `--system-prompt` flag).
 */
function composePrompt(run: ConversationBackendRun): string {
  let latestUser = '';
  for (const message of run.messages) {
    if (message.role === 'user') {
      latestUser = message.content;
    }
  }
  const systemPrompt = run.systemPrompt?.trim();
  if (systemPrompt !== undefined && systemPrompt !== '') {
    return `${systemPrompt}\n\n${latestUser}`;
  }

  return latestUser;
}

/** @description `local/<modelId>` when a custom endpoint provider is defined, else the raw model. */
function resolveModel(
  run: ConversationBackendRun,
  endpoint: LocalEndpoint | undefined,
): string {
  if (endpoint === undefined) {
    return run.model;
  }

  return `${LOCAL_ENDPOINT_PROVIDER_ID}/${run.model}`;
}

interface LocalEndpoint {
  readonly baseUrl: string;
  readonly imageInput: boolean;
  readonly model: string;
}

/**
 * @description The discovered local endpoint, only when the run names a URL and a model. A run that carries
 * attachments declares the model image-capable: the server refuses attachments for a local model
 * its endpoint does not list in `visionModels`, so any that arrive here were cleared for it.
 */
function resolveEndpoint(
  run: ConversationBackendRun,
): LocalEndpoint | undefined {
  const { baseUrl } = run;

  if (baseUrl === undefined || baseUrl === '' || run.model === '') {
    return undefined;
  }

  return {
    baseUrl,
    imageInput: (run.attachments ?? []).length > 0,
    model: run.model,
  };
}

/** @description Child env: the run's `mcpEnv` plus `OPENCODE_CONFIG` when a config was written. */
function resolveChildEnv(
  run: ConversationBackendRun,
  mcpConfigFile: OpencodeMcpConfigFile | null,
): Record<string, string> | undefined {
  if (mcpConfigFile === null) {
    return run.mcpEnv === undefined ? undefined : { ...run.mcpEnv };
  }

  return { ...run.mcpEnv, OPENCODE_CONFIG: mcpConfigFile.path };
}

async function* streamOpencode(
  run: ConversationBackendRun,
): AsyncGenerator<ConversationStreamChunk> {
  if (run.cwd === undefined || run.cwd === '') {
    throw new Error('The opencode backend requires a cwd.');
  }

  warnUnsupportedAdditionalDirectories('opencode', run.additionalDirectories);

  // MCP (and the scoped permission slice) have no CLI flag on opencode: write a
  // temp config outside the checkout and point opencode at it via OPENCODE_CONFIG
  // (removed in `finally`). The writer returns null when there is nothing to
  // write (no servers AND no permission slice), so `supervised`/default with no
  // managed servers adds no config. `fullAccess` is carried by `--auto` below,
  // not the config. Merge the config path with the run's mcpEnv into the child env.
  // A discovered local endpoint (run.baseUrl) is targeted by defining a custom
  // `@ai-sdk/openai-compatible` provider in the same temp config, keyed
  // `LOCAL_ENDPOINT_PROVIDER_ID`; the model is then `local/<modelId>`.
  const endpoint = resolveEndpoint(run);
  const mcpConfigFile: OpencodeMcpConfigFile | null = writeOpencodeMcpConfig(
    run.mcpServers ?? {},
    run.permissionMode,
    endpoint,
  );
  const childEnv = resolveChildEnv(run, mcpConfigFile);
  const model = resolveModel(run, endpoint);

  // Abort + timeouts are managed explicitly (not via the spawn `signal` option)
  // so teardown escalates SIGTERM→SIGKILL rather than a single signal. sessionId
  // is optional: absent → opencode mints a new session on this run.
  // opencode 2 changed the run flags; the probe is cached per binary.
  const bin = resolveOpencodeBin();
  const child = spawn(
    bin,
    buildOpencodeArgv({
      auto: run.permissionMode === CONVERSATION_PERMISSION_MODES.fullAccess,
      cliMajorVersion: detectOpencodeMajorVersion(bin),
      cwd: run.cwd,
      filePaths: attachmentPaths(run.attachments),
      model,
      prompt: withFileMentions(composePrompt(run), run.fileMentions),
      reasoning: run.reasoning,
      sessionId: run.sessionId,
    }),
    {
      cwd: run.cwd,
      env: buildScrubbedEnv(process.env, childEnv),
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
  const mapper = createOpencodeEventMapper();
  const emit = function* (
    lines: readonly string[],
  ): Generator<ConversationStreamChunk> {
    for (const line of lines) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(line);
      } catch {
        continue;
      }
      yield* mapper.map(parsed);
    }
  };

  try {
    resetIdle();
    if (child.stdout !== null) {
      for await (const data of child.stdout) {
        resetIdle();
        // A stdout read that maps to no chunk still reset the child's idle timer
        // above; surface it as a keepalive so the server backstop stays in step.
        yield* withKeepalive(emit(buffer.push(data)));
      }

      yield* emit(buffer.flush());
    }

    // opencode has no terminal `result` event — the turn ends when the process
    // exits. Emit the terminal chunk here, surfacing an error on a non-zero exit
    // (or teardown) and buffered stderr.
    const { code, error } = await closed;
    const failed =
      terminationReason !== null ||
      error !== null ||
      (code !== null && code !== 0);
    const message =
      terminationReason ?? describeExit('opencode', { code, error, stderr });
    yield {
      delta: '',
      done: true,
      error: failed ? message : null,
      kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
    };
  } finally {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
    }
    clearTimeout(wallTimer);
    run.signal?.removeEventListener('abort', onAbort);
    terminateChild(child, timeouts.graceMs);
    mcpConfigFile?.cleanup();
  }
}

/**
 * @description Backend for the opencode CLI.
 *
 * @public
 */
export const opencodeConversationBackend: ConversationBackend = {
  stream: streamOpencode,
};
