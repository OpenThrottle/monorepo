import { describe, expect, it, vi } from 'vitest';

import { CONVERSATION_REASONING_EFFORTS } from '../../types/conversation-backend.ts';
import { buildOpencodeArgv } from '../opencode-argv.ts';

/** @description The value after a flag, or undefined when the flag is absent. */
const valueAfter = (
  argv: readonly string[],
  flag: string,
): string | undefined => {
  return argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined;
};

describe('buildOpencodeArgv', () => {
  it('builds a first-turn run with no -s (opencode mints the session)', () => {
    const argv = buildOpencodeArgv({
      cliMajorVersion: undefined,
      cwd: '/repo',
      prompt: 'hello',
    });

    expect(argv).toEqual([
      'run',
      '--format',
      'json',
      '--dir',
      '/repo',
      '--',
      'hello',
    ]);
    expect(argv).not.toContain('-s');
  });

  it('resumes with -s and selects the model, prompt stays last after --', () => {
    const argv = buildOpencodeArgv({
      cliMajorVersion: undefined,
      cwd: '/repo',
      model: 'opencode/nemotron-3-ultra-free',
      prompt: '---\npersona\n---\ndo it',
      sessionId: 'ses_123',
    });

    expect(argv[argv.indexOf('-s') + 1]).toBe('ses_123');
    expect(argv[argv.indexOf('-m') + 1]).toBe('opencode/nemotron-3-ultra-free');
    expect(argv.at(-2)).toBe('--');
    expect(argv.at(-1)).toBe('---\npersona\n---\ndo it');
  });

  it('omits -s and -m when blank', () => {
    const argv = buildOpencodeArgv({
      cliMajorVersion: undefined,
      cwd: '/repo',
      model: '',
      prompt: 'hi',
      sessionId: '',
    });

    expect(argv).not.toContain('-s');
    expect(argv).not.toContain('-m');
  });

  describe('permission --auto', () => {
    it('emits --auto right after run when auto is true (fullAccess)', () => {
      const argv = buildOpencodeArgv({
        auto: true,
        cliMajorVersion: undefined,
        cwd: '/repo',
        prompt: 'hi',
      });

      expect(argv[0]).toBe('run');
      expect(argv[1]).toBe('--auto');
      expect(argv.at(-1)).toBe('hi');
    });

    it('omits --auto for the default/scoped postures', () => {
      expect(
        buildOpencodeArgv({
          auto: false,
          cliMajorVersion: undefined,
          cwd: '/repo',
          prompt: 'hi',
        }),
      ).not.toContain('--auto');
      expect(
        buildOpencodeArgv({
          cliMajorVersion: undefined,
          cwd: '/repo',
          prompt: 'hi',
        }),
      ).not.toContain('--auto');
    });
  });

  describe('reasoning effort → --variant', () => {
    const variantFor = (
      reasoning: (typeof CONVERSATION_REASONING_EFFORTS)[keyof typeof CONVERSATION_REASONING_EFFORTS],
    ): string | undefined => {
      return valueAfter(
        buildOpencodeArgv({
          cliMajorVersion: undefined,
          cwd: '/repo',
          prompt: 'hi',
          reasoning,
        }),
        '--variant',
      );
    };

    it('maps low/medium/high straight through', () => {
      expect(variantFor(CONVERSATION_REASONING_EFFORTS.low)).toBe('low');
      expect(variantFor(CONVERSATION_REASONING_EFFORTS.medium)).toBe('medium');
      expect(variantFor(CONVERSATION_REASONING_EFFORTS.high)).toBe('high');
    });

    it('maps extraHigh → high and (max, ultra) → max', () => {
      expect(variantFor(CONVERSATION_REASONING_EFFORTS.extraHigh)).toBe('high');
      expect(variantFor(CONVERSATION_REASONING_EFFORTS.max)).toBe('max');
      expect(variantFor(CONVERSATION_REASONING_EFFORTS.ultra)).toBe('max');
    });

    it('omits --variant when no reasoning level is given, prompt stays last', () => {
      const argv = buildOpencodeArgv({
        cliMajorVersion: undefined,
        cwd: '/repo',
        prompt: 'hi',
      });
      expect(argv).not.toContain('--variant');
      expect(argv.at(-1)).toBe('hi');
    });
  });

  describe('file attachments', () => {
    it('emits one --file per attachment, before the -- marker', () => {
      const argv = buildOpencodeArgv({
        cliMajorVersion: undefined,
        cwd: '/repo',
        filePaths: ['/att/a.png', '/att/b.jpg'],
        prompt: 'look',
      });

      expect(argv.filter((entry) => entry === '--file')).toHaveLength(2);
      expect(argv.slice(argv.indexOf('--file'), argv.indexOf('--'))).toEqual([
        '--file',
        '/att/a.png',
        '--file',
        '/att/b.jpg',
      ]);
      expect(argv.at(-1)).toBe('look');
    });

    it('emits no --file when there are none', () => {
      expect(
        buildOpencodeArgv({
          cliMajorVersion: undefined,
          cwd: '/repo',
          prompt: 'p',
        }),
      ).not.toContain('--file');
    });
  });
  describe('opencode 2 (cliMajorVersion >= 2)', () => {
    it('drops --dir and adds --standalone, prompt stays last', () => {
      const argv = buildOpencodeArgv({
        cliMajorVersion: 2,
        cwd: '/repo',
        prompt: 'hello',
      });

      expect(argv).toEqual([
        'run',
        '--standalone',
        '--format',
        'json',
        '--',
        'hello',
      ]);
    });

    it('keeps --auto, -s and --file', () => {
      const argv = buildOpencodeArgv({
        auto: true,
        cliMajorVersion: 2,
        cwd: '/repo',
        filePaths: ['/att/a.png'],
        prompt: 'hi',
        sessionId: 'ses_1',
      });

      expect(argv[1]).toBe('--auto');
      expect(valueAfter(argv, '-s')).toBe('ses_1');
      expect(valueAfter(argv, '--file')).toBe('/att/a.png');
      expect(argv).not.toContain('--dir');
    });

    it('folds the effort into -m provider/model#variant', () => {
      const argv = buildOpencodeArgv({
        cliMajorVersion: 2,
        cwd: '/repo',
        model: 'anthropic/claude-sonnet',
        prompt: 'hi',
        reasoning: CONVERSATION_REASONING_EFFORTS.extraHigh,
      });

      expect(valueAfter(argv, '-m')).toBe('anthropic/claude-sonnet#high');
      expect(argv).not.toContain('--variant');
    });

    it('passes the bare model when no effort is set', () => {
      const argv = buildOpencodeArgv({
        cliMajorVersion: 2,
        cwd: '/repo',
        model: 'anthropic/claude-sonnet',
        prompt: 'hi',
      });

      expect(valueAfter(argv, '-m')).toBe('anthropic/claude-sonnet');
    });

    it('omits the variant with a warning when no model is set', () => {
      const warn = vi.fn();
      const argv = buildOpencodeArgv({
        cliMajorVersion: 2,
        cwd: '/repo',
        prompt: 'hi',
        reasoning: CONVERSATION_REASONING_EFFORTS.max,
        warn,
      });

      expect(argv).not.toContain('-m');
      expect(argv).not.toContain('--variant');
      expect(warn).toHaveBeenCalledOnce();
    });

    it('does not warn when neither model nor effort is set', () => {
      const warn = vi.fn();
      buildOpencodeArgv({
        cliMajorVersion: 2,
        cwd: '/repo',
        prompt: 'hi',
        warn,
      });

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
