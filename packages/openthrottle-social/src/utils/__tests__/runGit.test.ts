import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runGit } from '../runGit.ts';

let directory = '';

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'run-git-'));
});

afterEach(async () => {
  await rm(directory, { force: true, recursive: true });
});

describe('runGit', () => {
  describe('when git succeeds', () => {
    it('returns trimmed stdout', async () => {
      const init = await runGit(['init', '--quiet', '-b', 'main'], directory);
      const branch = await runGit(
        ['symbolic-ref', '--short', 'HEAD'],
        directory,
      );

      expect(init).toEqual({ ok: true, value: '' });
      expect(branch).toEqual({ ok: true, value: 'main' });
    });
  });

  describe('when git fails', () => {
    it('returns the error message for a non-repository', async () => {
      const result = await runGit(['rev-parse', 'HEAD'], directory);

      expect(result.ok).toBe(false);
    });

    it('returns the error message for a missing directory', async () => {
      const result = await runGit(['status'], join(directory, 'nope'));

      expect(result).toMatchObject({ ok: false });
      expect(!result.ok && result.error.length).toBeGreaterThan(0);
    });
  });
});
