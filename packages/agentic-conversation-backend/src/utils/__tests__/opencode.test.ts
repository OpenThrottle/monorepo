import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ConversationStreamChunk } from '../../types/conversation-backend.ts';
import { CONVERSATION_REASONING_EFFORTS } from '../../types/conversation-backend.ts';
import { AGENT_IDLE_TIMEOUT_MS_ENV } from '../cursor-agent-teardown.ts';
import { opencodeConversationBackend } from '../opencode.ts';
import { OPENCODE_BIN_ENV } from '../opencode-argv.ts';

let dir: string;

/**
 * @description Write an executable node script and return its path. It answers the backend's
 * `--version` probe with `version` (v1's bare form by default) before running `body`.
 */
function writeFakeBin(name: string, body: string, version = '1.19.6'): string {
  const path = join(dir, name);
  const versionGuard = `if (process.argv.includes('--version')) { process.stdout.write(${JSON.stringify(version)} + '\\n'); process.exit(0); }`;
  writeFileSync(
    path,
    `#!/usr/bin/env node\n${versionGuard}\n${body}\n`,
    'utf8',
  );
  chmodSync(path, 0o755);
  return path;
}

// A successful streamed turn: step_start (mints session) → two text snapshots
// sharing a part id (suffix-dedup) → step_finish → clean exit (no result event).
const successBin = (): string => {
  return writeFakeBin(
    'opencode-success.js',
    `const lines = [
      JSON.stringify({ type: 'step_start', sessionID: 'ses_1', part: { id: 'prt_s', type: 'step-start', sessionID: 'ses_1' } }),
      JSON.stringify({ type: 'text', sessionID: 'ses_1', part: { id: 'prt_1', type: 'text', text: 'hello' } }),
      JSON.stringify({ type: 'text', sessionID: 'ses_1', part: { id: 'prt_1', type: 'text', text: 'hello world' } }),
      JSON.stringify({ type: 'step_finish', sessionID: 'ses_1', part: { type: 'step-finish', tokens: { total: 7 }, cost: 0 } }),
    ];
    process.stdout.write(lines.join('\\n') + '\\n');`,
  );
};

// A startup failure: nothing on stdout, a message on stderr, non-zero exit.
const errorBin = (): string => {
  return writeFakeBin(
    'opencode-error.js',
    `process.stderr.write('unknown model\\n');
    process.exit(1);`,
  );
};

// Emits one event, then hangs (no further output) until killed.
const hangBin = (): string => {
  return writeFakeBin(
    'opencode-hang.js',
    `process.stdout.write(JSON.stringify({ type: 'step_start', sessionID: 'ses_1', part: { id: 'prt_s', type: 'step-start' } }) + '\\n');
    setInterval(() => {}, 1000000);`,
  );
};

async function collect(
  run: Parameters<typeof opencodeConversationBackend.stream>[0],
): Promise<ConversationStreamChunk[]> {
  const chunks: ConversationStreamChunk[] = [];
  for await (const chunk of opencodeConversationBackend.stream(run)) {
    chunks.push(chunk);
  }
  return chunks;
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'opencode-adapter-'));
});

afterAll(() => {
  rmSync(dir, { force: true, recursive: true });
  delete process.env[OPENCODE_BIN_ENV];
});

describe('opencodeConversationBackend', () => {
  it('spawns, dedupes snapshot text by part id, and ends with a clean terminal on process exit', async () => {
    process.env[OPENCODE_BIN_ENV] = successBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'opencode/nemotron-3-ultra-free',
    });

    expect(chunks.map((chunk) => chunk.kind)).toEqual([
      'session',
      'text',
      'text',
      'usage',
      'text',
    ]);
    expect(chunks[0]?.metadata?.sessionId).toBe('ses_1');
    expect(chunks[1]?.delta).toBe('hello');
    expect(chunks[2]?.delta).toBe(' world');
    const terminal = chunks.at(-1);
    expect(terminal).toMatchObject({ done: true, error: null });
  });

  it('synthesizes a terminal error chunk from stderr when the process fails', async () => {
    process.env[OPENCODE_BIN_ENV] = errorBin();

    const chunks = await collect({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'bad/model',
    });

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ done: true });
    expect(chunks[0]?.error).toContain('unknown model');
  });

  it('requires cwd but not sessionId (opencode mints the session)', async () => {
    process.env[OPENCODE_BIN_ENV] = successBin();
    await expect(
      collect({ messages: [{ content: 'hi', role: 'user' }], model: 'm' }),
    ).rejects.toThrow('requires a cwd');
  });

  it('spawns with a scrubbed env: passes HOME but not arbitrary server secrets', async () => {
    process.env[OPENCODE_BIN_ENV] = writeFakeBin(
      'opencode-env.js',
      `const leaked = process.env.FAKE_SERVER_SECRET ? 'LEAKED' : 'clean';
      const home = process.env.HOME ? 'home:y' : 'home:n';
      process.stdout.write(JSON.stringify({ type: 'text', sessionID: 'ses_1', part: { id: 'p', type: 'text', text: leaked + '|' + home } }) + '\\n');`,
    );
    process.env.FAKE_SERVER_SECRET = 'super-secret-value';
    try {
      const chunks = await collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'm',
      });
      const textChunk = chunks.find((chunk) => chunk.kind === 'text');
      expect(textChunk?.delta).toBe('clean|home:y');
    } finally {
      delete process.env.FAKE_SERVER_SECRET;
    }
  });

  it('kills a hung process on the idle timeout and yields an idle-timeout error', async () => {
    process.env[OPENCODE_BIN_ENV] = hangBin();
    process.env[AGENT_IDLE_TIMEOUT_MS_ENV] = '200';
    try {
      const chunks = await collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'm',
      });
      const terminal = chunks.at(-1);
      expect(terminal).toMatchObject({ done: true });
      expect(terminal?.error).toContain('idle timeout');
    } finally {
      delete process.env[AGENT_IDLE_TIMEOUT_MS_ENV];
    }
  });

  it('tears down the child and yields a cancelled error when the signal aborts', async () => {
    process.env[OPENCODE_BIN_ENV] = hangBin();
    const controller = new AbortController();

    const chunks: ConversationStreamChunk[] = [];
    for await (const chunk of opencodeConversationBackend.stream({
      cwd: dir,
      messages: [{ content: 'hi', role: 'user' }],
      model: 'm',
      signal: controller.signal,
    })) {
      chunks.push(chunk);
      controller.abort();
    }

    const terminal = chunks.at(-1);
    expect(terminal).toMatchObject({ done: true });
    expect(terminal?.error).toContain('cancelled');
  });

  describe('argv per installed major', () => {
    /** @description A bin that reports `version` and echoes its run argv back as one text event. */
    const argvEchoBin = (name: string, version: string): string => {
      return writeFakeBin(
        name,
        `process.stdout.write(JSON.stringify({ type: 'text', sessionID: 'ses_1', part: { id: 'p', type: 'text', text: JSON.stringify(process.argv.slice(2)) } }) + '\\n');`,
        version,
      );
    };

    const spawnedArgv = async (): Promise<unknown> => {
      const chunks = await collect({
        cwd: dir,
        messages: [{ content: 'hi', role: 'user' }],
        model: 'anthropic/claude',
        reasoning: CONVERSATION_REASONING_EFFORTS.high,
      });
      const textChunk = chunks.find((chunk) => chunk.kind === 'text');

      return JSON.parse(textChunk?.delta ?? '[]');
    };

    it('keeps --dir and --variant for opencode 1', async () => {
      process.env[OPENCODE_BIN_ENV] = argvEchoBin(
        'opencode-v1-argv.js',
        '1.19.6',
      );

      const argv = await spawnedArgv();
      expect(argv).toContain('--dir');
      expect(argv).toContain('--variant');
      expect(argv).not.toContain('--standalone');
    });

    it('drops --dir, folds the variant into -m and adds --standalone for opencode 2', async () => {
      process.env[OPENCODE_BIN_ENV] = argvEchoBin(
        'opencode-v2-argv.js',
        'opencode v2.4.1',
      );

      const argv = await spawnedArgv();
      expect(argv).not.toContain('--dir');
      expect(argv).not.toContain('--variant');
      expect(argv).toContain('--standalone');
      expect(argv).toContain('anthropic/claude#high');
    });
  });
});
