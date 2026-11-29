import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { isRecord, isStringArray } from '@openthrottle/nodejs-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ConversationStreamChunk } from '../../types/conversation-backend.ts';
import {
  CONVERSATION_PERMISSION_MODES,
  CONVERSATION_STREAM_CHUNK_KINDS,
} from '../../types/conversation-backend.ts';
import { claudeConversationBackend } from '../claude.ts';
import { CLAUDE_BIN_ENV } from '../claude-argv.ts';
import { CLAUDE_CONFIG_DIR_ENV } from '../claude-config-dir.ts';
import { AGENT_IDLE_TIMEOUT_MS_ENV } from '../cursor-agent-teardown.ts';

let dir: string;

/** @description Write an executable node script and return its path. */
function writeFakeBin(name: string, body: string): string {
  const path = join(dir, name);
  writeFileSync(path, `#!/usr/bin/env node\n${body}\n`, 'utf8');
  chmodSync(path, 0o755);
  return path;
}

// A successful streamed turn: init → two nested text deltas → consolidated
// assistant echo (skipped) → result.
const successBin = (): string => {
  return writeFakeBin(
    'claude-success.js',
    `const lines = [
      JSON.stringify({ type: 'system', subtype: 'init', session_id: 'sess-1', cwd: '/x', model: 'claude-opus-4-8' }),
      JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'hello' } } }),
      JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: ' world' } } }),
      JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'hello world' }] } }),
      JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'hello world', usage: { output_tokens: 5 }, total_cost_usd: 0.04 }),
    ];
    process.stdout.write(lines.join('\\n') + '\\n');`,
  );
};

// A startup failure: nothing on stdout, a message on stderr, non-zero exit.
const errorBin = (): string => {
  return writeFakeBin(
    'claude-error.js',
    `process.stderr.write('Input must be provided\\n');
    process.exit(1);`,
  );
};

// Simulates an MCP tool call whose outcome depends on the permission grant in
// argv: with a grant (--allowedTools or bypassPermissions) it succeeds; without
// one it returns the headless "user declined the approval" is_error result —
// exactly the reported symptom. Lets a backend-level test prove the grant flips
// the outcome without invoking a real CLI.
const mcpToolBin = (): string => {
  return writeFakeBin(
    'claude-mcp-tool.js',
    `const argv = process.argv.slice(2).join(' ');
    const granted = argv.includes('--allowedTools') || argv.includes('bypassPermissions');
    const toolResult = granted
      ? { type: 'tool_result', tool_use_id: 't1', is_error: false, content: 'plan created' }
      : { type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'user declined the approval' };
    const lines = [
      JSON.stringify({ type: 'system', subtype: 'init', session_id: 'sess-1' }),
      JSON.stringify({ type: 'user', message: { role: 'user', content: [toolResult] } }),
      JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'done' }),
    ];
    process.stdout.write(lines.join('\\n') + '\\n');`,
  );
};

/** @description The metadata of the first tool_result chunk, if any. */
function firstToolResult(
  chunks: readonly ConversationStreamChunk[],
): Readonly<Record<string, unknown>> | undefined {
  return chunks.find(
    (candidate) =>
      candidate.kind === CONVERSATION_STREAM_CHUNK_KINDS.toolResult,
  )?.metadata;
}

const MCP_SERVERS = {
  'openthrottle-mcp': {
    args: ['./scripts/run-openthrottle-mcp.sh'],
    command: 'bash',
  },
};

// Emits one event, then hangs (no result, no further output) until killed.
const hangBin = (): string => {
  return writeFakeBin(
    'claude-hang.js',
    `process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init', session_id: 'sess-1' }) + '\\n');
    setInterval(() => {}, 1000000);`,
  );
};

// Emits ONLY null-mapped liveness events (system/hook_*, rate_limit_event) —
// each on its own stdout write (own data event) — before finally streaming text
// and a terminal result. Models the reported defect: `claude` is alive and
// emitting stdout (its own 120s idle never fires), but mapClaudeEvent returns
// null for these events, so nothing reaches the server's chunk-based idle timer.
const keepaliveBin = (): string => {
  return writeFakeBin(
    'claude-keepalive.js',
    `const emit = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
    emit({ type: 'system', subtype: 'hook_started', hook: 'SessionStart' });
    setTimeout(() => {
      emit({ type: 'rate_limit_event', rate_limit_info: { status: 'allowed_warning', resetsAt: 1800000000 } });
      setTimeout(() => {
        emit({ type: 'stream_event', event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'hi' } } });
        emit({ type: 'result', subtype: 'success', is_error: false, result: 'hi' });
      }, 25);
    }, 25);`,
  );
};

// A usage-limited turn: a rejected rate_limit_event (carries the reset), then a
// terminal 429 error result (carries none).
const usageLimitBin = (): string => {
  return writeFakeBin(
    'claude-usage-limit.js',
    `const emit = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
    emit({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', rateLimitType: 'five_hour', resetsAt: 1800000000 } });
    setTimeout(() => {
      emit({ type: 'result', subtype: 'success', is_error: true, api_error_status: 429, result: 'limit reached' });
    }, 25);`,
  );
};

// A two-call agent turn plus a subagent message: the terminal should carry the
// LAST main-thread call's context occupancy, not the summed result usage.
const contextBin = (): string => {
  return writeFakeBin(
    'claude-context.js',
    `const lines = [
      JSON.stringify({ type: 'assistant', parent_tool_use_id: null, message: { content: [], usage: { input_tokens: 10, cache_read_input_tokens: 1000, cache_creation_input_tokens: 0, output_tokens: 20 } } }),
      JSON.stringify({ type: 'assistant', parent_tool_use_id: null, message: { content: [], usage: { input_tokens: 5, cache_read_input_tokens: 1030, cache_creation_input_tokens: 40, output_tokens: 25 } } }),
      JSON.stringify({ type: 'assistant', parent_tool_use_id: 'task-1', message: { content: [], usage: { input_tokens: 9000, output_tokens: 1 } } }),
      JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'ok', usage: { input_tokens: 15, cache_read_input_tokens: 2030, output_tokens: 45 } }),
    ];
    process.stdout.write(lines.join('\\n') + '\\n');`,
  );
};

// Echoes the CLAUDE_CONFIG_DIR the child was spawned with (or 'none'), so a test
// can assert whether the headless turn was isolated onto a dedicated config dir.
const configDirBin = (): string => {
  return writeFakeBin(
    'claude-configdir.js',
    `const configDir = process.env.CLAUDE_CONFIG_DIR || 'none';
    process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: configDir }) + '\\n');`,
  );
};

// Reports its own argv plus, for each --add-dir value, the directory's file
// names as seen WHILE the turn is running.
const argvBin = (): string => {
  return writeFakeBin(
    'claude-argv.js',
    `const fs = require('node:fs');
    const argv = process.argv.slice(2);
    const dirs = argv.flatMap((arg, i) => (argv[i - 1] === '--add-dir' ? [arg] : []));
    const listing = Object.fromEntries(dirs.map((d) => [d, fs.readdirSync(d).sort()]));
    process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify({ argv, listing }) }) + '\\n');`,
  );
};

async function collect(
  run: Parameters<typeof claudeConversationBackend.stream>[0],
): Promise<ConversationStreamChunk[]> {
  const chunks: ConversationStreamChunk[] = [];
  for await (const chunk of claudeConversationBackend.stream(run)) {
    chunks.push(chunk);
  }
  return chunks;
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'claude-adapter-'));
});

afterAll(() => {
  rmSync(dir, { force: true, recursive: true });
  delete process.env[CLAUDE_BIN_ENV];
});

describe('claudeConversationBackend', () => {
  it('spawns, parses nested NDJSON, and yields session + text deltas + terminal (skipping the assistant echo)', async () => {
    process.env[CLAUDE_BIN_ENV] = successBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'claude-opus-4-8',
      sessionId: 'sess-1',
    });

    expect(chunks.map((chunk) => chunk.kind)).toEqual([
      'session',
      'text',
      'text',
      'usage',
    ]);
    expect(chunks[0]?.metadata?.sessionId).toBe('sess-1');
    expect(chunks[1]?.delta).toBe('hello');
    expect(chunks[2]?.delta).toBe(' world');
    const terminal = chunks.at(-1);
    expect(terminal).toMatchObject({ done: true, error: null });
    expect(terminal?.metadata?.result).toBe('hello world');
  });

  it('stamps the last main-thread call context occupancy onto the terminal chunk', async () => {
    process.env[CLAUDE_BIN_ENV] = contextBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    expect(chunks.at(-1)?.metadata?.contextTokens).toBe(5 + 1030 + 40 + 25);
  });

  it('leaves contextTokens off the terminal when no assistant usage was seen', async () => {
    process.env[CLAUDE_BIN_ENV] = successBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    expect(chunks.at(-1)?.metadata).not.toHaveProperty('contextTokens');
  });

  it('emits keepalive liveness chunks for null-mapped-but-alive stdout so the server idle backstop tracks the CLI stdout timer', async () => {
    process.env[CLAUDE_BIN_ENV] = keepaliveBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    const kinds = chunks.map((chunk) => chunk.kind);
    // Without keepalive emission the null-mapped events (hook_started,
    // rate_limit_event) produce NO chunk, so the server's chunk-based idle timer
    // sees no activity and trips mid-turn. A keepalive stands in for the quiet.
    expect(kinds).toContain(CONVERSATION_STREAM_CHUNK_KINDS.keepalive);
    // Keepalives are pure liveness: empty delta, non-terminal, no payload.
    const keepalive = chunks.find(
      (chunk) => chunk.kind === CONVERSATION_STREAM_CHUNK_KINDS.keepalive,
    );
    expect(keepalive).toMatchObject({ delta: '', done: false });
    // A keepalive precedes the first real text (it covered a quiet stretch).
    expect(
      kinds.indexOf(CONVERSATION_STREAM_CHUNK_KINDS.keepalive),
    ).toBeLessThan(kinds.indexOf(CONVERSATION_STREAM_CHUNK_KINDS.text));
    // The turn still completes normally with its text + terminal result.
    expect(chunks.some((chunk) => chunk.delta === 'hi')).toBe(true);
    expect(chunks.at(-1)).toMatchObject({ done: true, error: null });
  });

  it('carries the rejected rate_limit_event resetsAt onto the terminal chunk of a 429 result', async () => {
    process.env[CLAUDE_BIN_ENV] = usageLimitBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    const resetsAt = new Date(1_800_000_000_000).toISOString();
    expect(chunks.map((chunk) => chunk.kind)).toEqual([
      CONVERSATION_STREAM_CHUNK_KINDS.usageLimit,
      CONVERSATION_STREAM_CHUNK_KINDS.usage,
    ]);
    expect(chunks[0]?.metadata).toEqual({
      rateLimitType: 'five_hour',
      resetsAt,
    });
    expect(chunks.at(-1)).toMatchObject({
      done: true,
      error: 'limit reached',
      metadata: {
        apiErrorStatus: 429,
        usageLimit: { rateLimitType: 'five_hour', resetsAt },
      },
    });
  });

  it('synthesizes a terminal error chunk from stderr when the process fails with no result', async () => {
    process.env[CLAUDE_BIN_ENV] = errorBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ done: true });
    expect(chunks[0]?.error).toContain('Input must be provided');
  });

  it('requires cwd and sessionId', async () => {
    process.env[CLAUDE_BIN_ENV] = successBin();
    await expect(
      collect({
        messages: [{ content: 'hi', role: 'user' }],
        model: 'm',
        sessionId: 's',
      }),
    ).rejects.toThrow('requires a cwd');
    await expect(
      collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'm',
      }),
    ).rejects.toThrow('requires a sessionId');
  });

  it('spawns with a scrubbed env: passes HOME but not arbitrary server secrets', async () => {
    process.env[CLAUDE_BIN_ENV] = writeFakeBin(
      'claude-env.js',
      `const leaked = process.env.FAKE_SERVER_SECRET ? 'LEAKED' : 'clean';
      const home = process.env.HOME ? 'home:y' : 'home:n';
      process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: leaked + '|' + home }) + '\\n');`,
    );
    process.env.FAKE_SERVER_SECRET = 'super-secret-value';
    try {
      const chunks = await collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'auto',
        sessionId: 'sess-1',
      });
      const terminal = chunks.at(-1);
      expect(terminal?.metadata?.result).toBe('clean|home:y');
    } finally {
      delete process.env.FAKE_SERVER_SECRET;
    }
  });

  it('isolates a headless turn onto a dedicated CLAUDE_CONFIG_DIR when OPENTHROTTLE_CLAUDE_CONFIG_DIR is set (skips user plugin hooks)', async () => {
    process.env[CLAUDE_BIN_ENV] = configDirBin();
    const isolated = join(dir, 'isolated-claude-config');
    process.env[CLAUDE_CONFIG_DIR_ENV] = isolated;
    try {
      const chunks = await collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'auto',
        sessionId: 'sess-1',
      });
      expect(chunks.at(-1)?.metadata?.result).toBe(isolated);
    } finally {
      delete process.env[CLAUDE_CONFIG_DIR_ENV];
    }
  });

  it('leaves CLAUDE_CONFIG_DIR unset by default so subscription auth on the real config dir is preserved', async () => {
    process.env[CLAUDE_BIN_ENV] = configDirBin();
    const previous = process.env.CLAUDE_CONFIG_DIR;
    delete process.env.CLAUDE_CONFIG_DIR;
    delete process.env[CLAUDE_CONFIG_DIR_ENV];
    try {
      const chunks = await collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'auto',
        sessionId: 'sess-1',
      });
      expect(chunks.at(-1)?.metadata?.result).toBe('none');
    } finally {
      if (previous !== undefined) {
        process.env.CLAUDE_CONFIG_DIR = previous;
      }
    }
  });

  it('passes the run mcpEnv (OT MCP token + API URLs) through to the child on top of the allowlist', async () => {
    process.env[CLAUDE_BIN_ENV] = writeFakeBin(
      'claude-mcpenv.js',
      `const token = process.env.OPENTHROTTLE_MCP_AUTH_TOKEN || 'none';
      const url = process.env.API_URL || 'none';
      process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: token + '|' + url }) + '\\n');`,
    );

    const chunks = await collect({
      cwd: dir,
      mcpEnv: {
        API_URL: 'http://localhost:6021',
        API_URL_INTERNAL: 'http://localhost:6021',
        OPENTHROTTLE_MCP_AUTH_TOKEN: 'ot_sa_test',
      },
      mcpServers: {
        'openthrottle-mcp': {
          args: ['./scripts/run-openthrottle-mcp.sh'],
          command: 'bash',
        },
      },
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    expect(chunks.at(-1)?.metadata?.result).toBe(
      'ot_sa_test|http://localhost:6021',
    );
  });

  it('kills a hung process on the idle timeout and yields an idle-timeout error', async () => {
    process.env[CLAUDE_BIN_ENV] = hangBin();
    process.env[AGENT_IDLE_TIMEOUT_MS_ENV] = '200';
    try {
      const chunks = await collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'auto',
        sessionId: 'sess-1',
      });
      const terminal = chunks.at(-1);
      expect(terminal).toMatchObject({ done: true });
      expect(terminal?.error).toContain('idle timeout');
    } finally {
      delete process.env[AGENT_IDLE_TIMEOUT_MS_ENV];
    }
  });

  it('default posture: a managed MCP tool call is NOT auto-declined', async () => {
    process.env[CLAUDE_BIN_ENV] = mcpToolBin();

    const chunks = await collect({
      cwd: dir,
      mcpServers: MCP_SERVERS,
      messages: [{ content: 'create a plan', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    const block = firstToolResult(chunks);
    expect(block).toBeDefined();
    expect(block?.['isError']).not.toBe(true);
    expect(JSON.stringify(block)).not.toContain('declined');
  });

  it('fullAccess posture: a managed MCP tool call is NOT auto-declined', async () => {
    process.env[CLAUDE_BIN_ENV] = mcpToolBin();

    const chunks = await collect({
      cwd: dir,
      mcpServers: MCP_SERVERS,
      messages: [{ content: 'create a plan', role: 'user' }],
      model: 'auto',
      permissionMode: CONVERSATION_PERMISSION_MODES.fullAccess,
      sessionId: 'sess-1',
    });

    const block = firstToolResult(chunks);
    expect(block?.['isError']).not.toBe(true);
    expect(JSON.stringify(block)).not.toContain('declined');
  });

  it('control: with no permission grant the same tool call IS declined (reproduces the reported symptom)', async () => {
    process.env[CLAUDE_BIN_ENV] = mcpToolBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'create a plan', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    const block = firstToolResult(chunks);
    expect(block?.['isError']).toBe(true);
    expect(JSON.stringify(block)).toContain('declined');
  });

  it('tears down the child and yields a cancelled error when the signal aborts', async () => {
    process.env[CLAUDE_BIN_ENV] = hangBin();
    const controller = new AbortController();

    const chunks: ConversationStreamChunk[] = [];
    for await (const chunk of claudeConversationBackend.stream({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
      signal: controller.signal,
    })) {
      chunks.push(chunk);
      controller.abort();
    }

    const terminal = chunks.at(-1);
    expect(terminal).toMatchObject({ done: true });
    expect(terminal?.error).toContain('cancelled');
  });
});

describe('claudeConversationBackend attachments', () => {
  const sha = 'a'.repeat(64);
  const turnResult = (
    chunks: readonly ConversationStreamChunk[],
  ): { argv: string[]; listing: Record<string, string[]> } => {
    const raw = chunks.at(-1)?.metadata?.result;
    const parsed: unknown = JSON.parse(typeof raw === 'string' ? raw : '{}');
    if (
      !isRecord(parsed) ||
      !isStringArray(parsed['argv']) ||
      !isRecord(parsed['listing'])
    ) {
      throw new Error('stub did not report argv');
    }
    const listing: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed['listing'])) {
      if (isStringArray(value)) {
        listing[key] = value;
      }
    }
    return { argv: parsed['argv'], listing };
  };

  it('grants only a per-turn directory holding exactly the turn files, and removes it after the run', async () => {
    process.env[CLAUDE_BIN_ENV] = argvBin();
    const root = mkdtempSync(join(dir, 'attachments-'));
    const mine = join(root, `${sha}.png`);
    const other = join(root, `${'b'.repeat(64)}.png`);
    writeFileSync(mine, 'mine');
    writeFileSync(other, 'someone else');

    const chunks = await collect({
      attachments: [{ mimeType: 'image/png', path: mine, sha256: sha }],
      cwd: dir,
      messages: [{ content: 'look', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    const { argv, listing } = turnResult(chunks);
    const grants = argv.flatMap((arg, i) =>
      argv[i - 1] === '--add-dir' ? [arg] : [],
    );
    expect(grants).toHaveLength(1);
    const turnDir = grants[0] ?? '';
    expect(turnDir).not.toBe(root);
    expect(turnDir.startsWith(`${root}/.turn-`)).toBe(true);
    expect(listing[turnDir]).toEqual([`${sha}.png`]);
    const prompt = argv.at(-1) ?? '';
    expect(prompt).toContain(`- ${turnDir}/${sha}.png`);
    expect(prompt).not.toContain(mine);
    expect(existsSync(turnDir)).toBe(false);
    expect(readdirSync(root).sort()).toEqual([
      `${sha}.png`,
      `${'b'.repeat(64)}.png`,
    ]);
  });

  it('removes the per-turn directory when the turn is aborted', async () => {
    process.env[CLAUDE_BIN_ENV] = hangBin();
    const root = mkdtempSync(join(dir, 'attachments-'));
    const file = join(root, `${sha}.png`);
    writeFileSync(file, 'x');
    const controller = new AbortController();

    for await (const _chunk of claudeConversationBackend.stream({
      attachments: [{ mimeType: 'image/png', path: file, sha256: sha }],
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
      signal: controller.signal,
    })) {
      controller.abort();
    }

    expect(readdirSync(root)).toEqual([`${sha}.png`]);
  });

  it('passes no --add-dir when the turn has no attachments', async () => {
    process.env[CLAUDE_BIN_ENV] = argvBin();
    mkdirSync(join(dir, 'unused'), { recursive: true });

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    expect(turnResult(chunks)).toMatchObject({
      argv: expect.not.arrayContaining(['--add-dir']),
    });
  });

  it('fails the turn with a terminal error when an attachment cannot be staged', async () => {
    process.env[CLAUDE_BIN_ENV] = argvBin();
    const root = mkdtempSync(join(dir, 'attachments-'));

    const chunks = await collect({
      attachments: [
        { mimeType: 'image/png', path: join(root, `${sha}.png`), sha256: sha },
      ],
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'auto',
      sessionId: 'sess-1',
    });

    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.error).toContain('Could not stage');
    expect(readdirSync(root)).toEqual([]);
  });
});
