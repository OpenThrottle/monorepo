import { describe, expect, it } from 'vitest';

import {
  CONVERSATION_PERMISSION_MODES,
  CONVERSATION_REASONING_EFFORTS,
} from '../../types/conversation-backend.ts';
import { buildCodexArgv } from '../codex-argv.ts';

/** @description The value after a flag, or undefined when the flag is absent. */
const valueAfter = (
  argv: readonly string[],
  flag: string,
): string | undefined => {
  return argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined;
};

describe('buildCodexArgv', () => {
  it('starts a fresh `exec` turn with --json and a read-only sandbox by default', () => {
    const argv = buildCodexArgv({ prompt: 'hello', resume: false });

    expect(argv).toEqual([
      'exec',
      '--json',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '--',
      'hello',
    ]);
  });

  it('resumes via `exec resume <id>` with the prompt after the `--` marker', () => {
    const argv = buildCodexArgv({
      prompt: 'again',
      resume: true,
      sessionId: 'thread-1',
    });

    expect(argv.slice(0, 2)).toEqual(['exec', 'resume']);
    // Session id then prompt are the two positionals after the terminator.
    expect(argv.slice(-3)).toEqual(['--', 'thread-1', 'again']);
  });

  it('throws when resuming without a session id', () => {
    expect(() =>
      buildCodexArgv({ prompt: 'x', resume: true, sessionId: '  ' }),
    ).toThrow('requires a sessionId');
  });

  it('adds --model when provided, omits it for blank/auto', () => {
    expect(
      valueAfter(
        buildCodexArgv({ model: 'gpt-5-codex', prompt: 'p', resume: false }),
        '--model',
      ),
    ).toBe('gpt-5-codex');
    expect(
      buildCodexArgv({ model: 'auto', prompt: 'p', resume: false }),
    ).not.toContain('--model');
    expect(
      buildCodexArgv({ model: '', prompt: 'p', resume: false }),
    ).not.toContain('--model');
  });

  it('keeps the prompt last, after a `--` terminator (guards a leading-dash prompt)', () => {
    const argv = buildCodexArgv({ prompt: '--not-a-flag', resume: false });
    expect(argv.at(-2)).toBe('--');
    expect(argv.at(-1)).toBe('--not-a-flag');
  });

  describe('local endpoint (baseUrl)', () => {
    it('adds --oss + --local-provider ollama + a quoted base_url override', () => {
      const argv = buildCodexArgv({
        baseUrl: 'http://localhost:11434/v1',
        model: 'llama3',
        prompt: 'p',
        resume: false,
      });

      expect(argv).toContain('--oss');
      expect(valueAfter(argv, '--local-provider')).toBe('ollama');
      expect(valueAfter(argv, '-c')).toBe(
        'model_providers.oss.base_url="http://localhost:11434/v1"',
      );
      expect(valueAfter(argv, '--model')).toBe('llama3');
    });

    it('omits the endpoint flags when no baseUrl is set', () => {
      const argv = buildCodexArgv({ prompt: 'p', resume: false });
      expect(argv).not.toContain('--oss');
      expect(argv).not.toContain('-c');
    });
  });

  describe('permission mode → sandbox policy', () => {
    it('fullAccess → --dangerously-bypass-approvals-and-sandbox (no --sandbox)', () => {
      const argv = buildCodexArgv({
        permissionMode: CONVERSATION_PERMISSION_MODES.fullAccess,
        prompt: 'p',
        resume: false,
      });
      expect(argv).toContain('--dangerously-bypass-approvals-and-sandbox');
      expect(argv).not.toContain('--sandbox');
    });

    it('autoAcceptEdits → --sandbox workspace-write', () => {
      const argv = buildCodexArgv({
        permissionMode: CONVERSATION_PERMISSION_MODES.autoAcceptEdits,
        prompt: 'p',
        resume: false,
      });
      expect(valueAfter(argv, '--sandbox')).toBe('workspace-write');
    });

    it('supervised → --sandbox read-only', () => {
      const argv = buildCodexArgv({
        permissionMode: CONVERSATION_PERMISSION_MODES.supervised,
        prompt: 'p',
        resume: false,
      });
      expect(valueAfter(argv, '--sandbox')).toBe('read-only');
    });
  });

  describe('resume keeps the sandbox policy without --sandbox', () => {
    // `codex exec resume` (0.167.0) rejects `--sandbox`; the same policy goes in
    // through the `sandbox_mode` config key.
    const resumed = (
      permissionMode: Parameters<typeof buildCodexArgv>[0]['permissionMode'],
    ): string[] => {
      return buildCodexArgv({
        permissionMode,
        prompt: 'p',
        resume: true,
        sessionId: 'thread-1',
      });
    };

    it('default and supervised → -c sandbox_mode="read-only"', () => {
      for (const mode of [
        undefined,
        CONVERSATION_PERMISSION_MODES.supervised,
      ]) {
        const argv = resumed(mode);
        expect(argv).not.toContain('--sandbox');
        expect(valueAfter(argv, '-c')).toBe('sandbox_mode="read-only"');
      }
    });

    it('autoAcceptEdits → -c sandbox_mode="workspace-write"', () => {
      const argv = resumed(CONVERSATION_PERMISSION_MODES.autoAcceptEdits);
      expect(argv).not.toContain('--sandbox');
      expect(valueAfter(argv, '-c')).toBe('sandbox_mode="workspace-write"');
    });

    it('fullAccess keeps the bypass flag, which resume accepts', () => {
      const argv = resumed(CONVERSATION_PERMISSION_MODES.fullAccess);
      expect(argv).toContain('--dangerously-bypass-approvals-and-sandbox');
      expect(argv).not.toContain('-c');
    });
  });

  describe('reasoning effort → -c model_reasoning_effort', () => {
    const effortFor = (
      reasoning: (typeof CONVERSATION_REASONING_EFFORTS)[keyof typeof CONVERSATION_REASONING_EFFORTS],
    ): string | undefined => {
      return valueAfter(
        buildCodexArgv({ prompt: 'p', reasoning, resume: false }),
        '-c',
      );
    };

    it('maps low/medium straight through', () => {
      expect(effortFor(CONVERSATION_REASONING_EFFORTS.low)).toBe(
        'model_reasoning_effort=low',
      );
      expect(effortFor(CONVERSATION_REASONING_EFFORTS.medium)).toBe(
        'model_reasoning_effort=medium',
      );
    });

    it('caps high/extraHigh/max/ultra at high (OpenAI ceiling)', () => {
      for (const level of [
        CONVERSATION_REASONING_EFFORTS.high,
        CONVERSATION_REASONING_EFFORTS.extraHigh,
        CONVERSATION_REASONING_EFFORTS.max,
        CONVERSATION_REASONING_EFFORTS.ultra,
      ]) {
        expect(effortFor(level)).toBe('model_reasoning_effort=high');
      }
    });

    it('omits the override when no reasoning level is given, prompt stays last', () => {
      const argv = buildCodexArgv({ prompt: 'p', resume: false });
      expect(argv).not.toContain('-c');
      expect(argv.at(-1)).toBe('p');
    });
  });

  describe('image attachments', () => {
    const IMAGES = ['/att/a.png', '/att/b.jpg'];

    it('emits one --image per attachment, before the -- marker', () => {
      const argv = buildCodexArgv({
        imagePaths: IMAGES,
        prompt: 'look',
        resume: false,
      });

      expect(argv.filter((entry) => entry === '--image')).toHaveLength(2);
      expect(argv.indexOf('--image')).toBeLessThan(argv.indexOf('--'));
      expect(argv.slice(argv.indexOf('--image'), argv.indexOf('--'))).toEqual([
        '--image',
        '/att/a.png',
        '--image',
        '/att/b.jpg',
      ]);
      expect(argv.at(-1)).toBe('look');
    });

    it('also emits them on a resumed turn, ahead of the session id and prompt', () => {
      const argv = buildCodexArgv({
        imagePaths: IMAGES,
        prompt: 'look',
        resume: true,
        sessionId: 'thread-1',
      });

      expect(argv.slice(0, 2)).toEqual(['exec', 'resume']);
      expect(argv.indexOf('--image')).toBeLessThan(argv.indexOf('--'));
      expect(argv.slice(-3)).toEqual(['--', 'thread-1', 'look']);
    });

    it('emits no --image when there are none', () => {
      expect(buildCodexArgv({ prompt: 'p', resume: false })).not.toContain(
        '--image',
      );
    });
  });
});
