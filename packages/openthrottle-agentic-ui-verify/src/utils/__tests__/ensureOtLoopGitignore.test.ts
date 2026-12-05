import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ensureOtLoopGitignore } from '../ensureOtLoopGitignore.ts';

describe('ensureOtLoopGitignore', () => {
  let root = '';

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'ot-loop-gitignore-'));
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it('creates a self-ignoring .gitignore at the nearest .ot-loop ancestor', () => {
    const outDir = join(root, '.ot-loop', 'evidence', 'manual');

    mkdirSync(outDir, { recursive: true });
    ensureOtLoopGitignore(outDir);

    expect(readFileSync(join(root, '.ot-loop', '.gitignore'), 'utf8')).toBe(
      '*\n',
    );
  });

  it('never overwrites an existing .gitignore', () => {
    const outDir = join(root, '.ot-loop', 'evidence');
    const file = join(root, '.ot-loop', '.gitignore');

    mkdirSync(outDir, { recursive: true });
    writeFileSync(file, 'custom\n', 'utf8');
    ensureOtLoopGitignore(outDir);

    expect(readFileSync(file, 'utf8')).toBe('custom\n');
  });

  it('does nothing for an out dir outside .ot-loop', () => {
    const outDir = join(root, 'shots');

    mkdirSync(outDir, { recursive: true });
    ensureOtLoopGitignore(outDir);

    expect(existsSync(join(root, '.gitignore'))).toBe(false);
    expect(existsSync(join(outDir, '.gitignore'))).toBe(false);
  });
});
