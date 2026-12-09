import { describe, expect, it } from 'vitest';

import {
  addedLinesOf,
  countChangedLines,
  parseUnifiedDiff,
  renderDiffForPrompt,
  sliceDiffForCheck,
  visibleLinesOf,
} from '../diff.ts';

const DIFF = [
  'diff --git a/packages/a/src/user.ts b/packages/a/src/user.ts',
  'index 111..222 100644',
  '--- a/packages/a/src/user.ts',
  '+++ b/packages/a/src/user.ts',
  '@@ -1,4 +1,5 @@',
  ' export interface User {',
  '-  id: string;',
  '--- not a header, a deleted line',
  '+  readonly id: string;',
  '+  name: string;',
  '+  email: string;',
  ' }',
  'diff --git a/packages/a/src/new.ts b/packages/a/src/new.ts',
  'new file mode 100644',
  '--- /dev/null',
  '+++ b/packages/a/src/new.ts',
  '@@ -0,0 +1,2 @@',
  '+export const a = 1;',
  '+export const b = 2;',
  '\\ No newline at end of file',
  'diff --git a/old.md b/old.md',
  'deleted file mode 100644',
  '--- a/old.md',
  '+++ /dev/null',
  '@@ -1 +0,0 @@',
  '-gone',
  'diff --git a/docs/from.md b/docs/to.md',
  'similarity index 90%',
  'rename from docs/from.md',
  'rename to docs/to.md',
  '--- a/docs/from.md',
  '+++ b/docs/to.md',
  '@@ -10,2 +10,2 @@ heading',
  ' keep',
  '-old',
  '+new',
  'diff --git a/logo.png b/logo.png',
  'Binary files a/logo.png and b/logo.png differ',
  'diff --git a/packages/a/__generated__/gql.ts b/packages/a/__generated__/gql.ts',
  '--- a/packages/a/__generated__/gql.ts',
  '+++ b/packages/a/__generated__/gql.ts',
  '@@ -1 +1 @@',
  '-x',
  '+y',
  '',
].join('\n');

describe('parseUnifiedDiff', () => {
  const files = parseUnifiedDiff(DIFF);

  it('reads every file with its status', () => {
    expect(files.map((file) => [file.path, file.status, file.binary])).toEqual([
      ['packages/a/src/user.ts', 'modified', false],
      ['packages/a/src/new.ts', 'added', false],
      ['old.md', 'deleted', false],
      ['docs/to.md', 'renamed', false],
      ['logo.png', 'modified', true],
      ['packages/a/__generated__/gql.ts', 'modified', false],
    ]);
  });

  it('keeps the base path of a rename', () => {
    expect(files[3]?.oldPath).toBe('docs/from.md');
  });

  it('reads a deleted line that looks like a file header as a deleted line', () => {
    const lines = files[0]?.hunks[0]?.lines ?? [];

    expect(lines.filter((line) => line.kind === 'delete')).toHaveLength(2);
  });

  it('numbers added and context lines on the head side', () => {
    const file = files[0];

    expect(file && [...addedLinesOf(file).keys()]).toEqual([2, 3, 4]);
    expect(file && visibleLinesOf(file).get(5)).toBe('}');
  });

  it('starts numbering at the hunk header', () => {
    const file = files[3];

    expect(file && [...addedLinesOf(file).entries()]).toEqual([[11, 'new']]);
  });

  describe('when the input is empty', () => {
    it('returns no files', () => {
      expect(parseUnifiedDiff('')).toEqual([]);
    });
  });
});

describe('countChangedLines', () => {
  it('counts added and deleted lines', () => {
    expect(countChangedLines(parseUnifiedDiff(DIFF))).toBe(12);
  });
});

describe('sliceDiffForCheck', () => {
  const files = parseUnifiedDiff(DIFF);

  it('keeps matching files and drops deleted, binary and generated ones', () => {
    const slice = sliceDiffForCheck(files, { ignore: [], paths: ['**/*'] });

    expect(slice.map((file) => file.path)).toEqual([
      'packages/a/src/user.ts',
      'packages/a/src/new.ts',
      'docs/to.md',
    ]);
  });

  it('applies paths then ignore', () => {
    const slice = sliceDiffForCheck(files, {
      ignore: ['**/new.ts'],
      paths: ['packages/**/*.{ts,tsx}'],
    });

    expect(slice.map((file) => file.path)).toEqual(['packages/a/src/user.ts']);
  });
});

describe('renderDiffForPrompt', () => {
  it('puts the head line number in a gutter and none on deleted lines', () => {
    const [first] = parseUnifiedDiff(DIFF);
    const text = renderDiffForPrompt(first ? [first] : []);

    expect(text).toContain('=== packages/a/src/user.ts (modified)');
    expect(text).toContain('+     2 |   readonly id: string;');
    expect(text).toContain('-       |   id: string;');
    expect(text).toContain('      1 | export interface User {');
  });
});
