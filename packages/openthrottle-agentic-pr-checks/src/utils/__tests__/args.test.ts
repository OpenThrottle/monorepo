import { describe, expect, it } from 'vitest';

import { parsePrChecksArgs } from '../args.ts';

const ENV = { GITHUB_TOKEN: 'secret' };

describe('parsePrChecksArgs', () => {
  it('applies defaults', () => {
    const result = parsePrChecksArgs(
      ['--', '--repo', 'o/r', '--pr', '12'],
      ENV,
      '/repo',
    );

    expect(result).toEqual({
      kind: 'ok',
      options: {
        checksDir: undefined,
        concurrency: undefined,
        driverId: 'claude',
        dryRun: false,
        model: undefined,
        owner: 'o',
        pullNumber: 12,
        remote: 'origin',
        repo: 'r',
        repoDir: '/repo',
        reporter: 'check-runs',
        token: 'secret',
      },
    });
  });

  it('reads every flag', () => {
    const result = parsePrChecksArgs(
      [
        '--repo',
        'o/r',
        '--pr',
        '3',
        '--driver',
        'claude',
        '--model',
        'opus',
        '--report',
        'statuses',
        '--concurrency',
        '2',
        '--checks-dir',
        'local/checks',
        '--dry-run',
      ],
      { GH_TOKEN: 'gh' },
      '/repo',
    );

    expect(result.kind === 'ok' && result.options).toMatchObject({
      checksDir: 'local/checks',
      concurrency: 2,
      dryRun: true,
      model: 'opus',
      reporter: 'statuses',
      token: 'gh',
    });
  });

  describe('when the input is invalid', () => {
    it.each([
      ['a bad repo', ['--repo', 'nope', '--pr', '1'], ENV],
      ['a bad pr', ['--repo', 'o/r', '--pr', 'x'], ENV],
      ['a bad report', ['--repo', 'o/r', '--pr', '1', '--report', 'x'], ENV],
      [
        'a bad concurrency',
        ['--repo', 'o/r', '--pr', '1', '--concurrency', '0'],
        ENV,
      ],
      ['a flag without value', ['--repo'], ENV],
      ['an unknown flag', ['--repo', 'o/r', '--pr', '1', '--yolo'], ENV],
      ['no token', ['--repo', 'o/r', '--pr', '1'], {}],
      [
        'checks-dir without dry-run',
        ['--repo', 'o/r', '--pr', '1', '--checks-dir', 'x'],
        ENV,
      ],
    ])('rejects %s', (_label, argv, env) => {
      expect(parsePrChecksArgs(argv, env, '/repo').kind).toBe('error');
    });
  });

  describe('when help is asked for', () => {
    it('returns help', () => {
      expect(parsePrChecksArgs(['--help'], {}, '/repo')).toEqual({
        kind: 'help',
      });
    });
  });
});
