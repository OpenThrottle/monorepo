import { describe, expect, it } from 'vitest';

import { isCheckFilePath, loadChecks, parseCheckFile } from '../check-file.ts';

const file = (path: string, frontmatter: string, body = 'Flag it.') => {
  return { content: `---\n${frontmatter}\n---\n\n${body}\n`, path };
};

const CORE = 'name: Readonly\ndescription: Props are readonly.';

describe('parseCheckFile', () => {
  describe('when only the Continue core keys are set', () => {
    it('fills every OT default', () => {
      const result = parseCheckFile(file('.continue/checks/readonly.md', CORE));

      expect(result).toEqual({
        check: {
          body: 'Flag it.',
          description: 'Props are readonly.',
          ignore: [],
          maxFindings: 10,
          mode: 'advisory',
          model: undefined,
          name: 'Readonly',
          paths: ['**/*'],
          slug: 'readonly',
          sourcePath: '.continue/checks/readonly.md',
          warnings: [],
        },
        kind: 'ok',
      });
    });
  });

  describe('when every OT key is set', () => {
    it('reads them', () => {
      const result = parseCheckFile(
        file(
          '.agents/checks/readonly.md',
          `${CORE}\npaths: ['packages/**']\nignore: ['**/*.test.ts']\nmode: blocking\nmodel: opus\nmaxFindings: 3`,
        ),
      );

      expect(result.kind === 'ok' && result.check).toMatchObject({
        ignore: ['**/*.test.ts'],
        maxFindings: 3,
        mode: 'blocking',
        model: 'opus',
        paths: ['packages/**'],
      });
    });
  });

  describe('when an unknown key is set', () => {
    it('warns and still loads', () => {
      const result = parseCheckFile(
        file('.agents/checks/readonly.md', `${CORE}\ntools: [Bash]`),
      );

      expect(result.kind === 'ok' && result.check.warnings).toEqual([
        'unknown frontmatter key "tools" was ignored',
      ]);
    });
  });

  describe('when the file is invalid', () => {
    it.each([
      ['a non-kebab file name', file('.agents/checks/Read_Only.md', CORE)],
      ['no frontmatter', { content: 'Flag it.', path: '.agents/checks/x.md' }],
      ['bad YAML', file('.agents/checks/x.md', 'name: [unclosed')],
      ['a missing description', file('.agents/checks/x.md', 'name: X')],
      ['a haiku model', file('.agents/checks/x.md', `${CORE}\nmodel: haiku`)],
      [
        'too many findings',
        file('.agents/checks/x.md', `${CORE}\nmaxFindings: 26`),
      ],
      ['an empty body', file('.agents/checks/x.md', CORE, '')],
    ])('rejects %s', (_label, input) => {
      expect(parseCheckFile(input).kind).toBe('error');
    });
  });
});

describe('isCheckFilePath', () => {
  it.each([
    ['.agents/checks/readonly.md', true],
    ['.continue/checks/readonly.md', true],
    ['.agents/checks/README.md', false],
    ['.agents/checks/_template.md', false],
    ['.agents/checks/nested/readonly.md', false],
    ['.agents/prompts/Job_X.md', false],
  ])('%s → %s', (path, expected) => {
    expect(isCheckFilePath(path)).toBe(expected);
  });
});

describe('loadChecks', () => {
  it('skips files that are not checks and sorts by slug', () => {
    const loaded = loadChecks([
      file('.agents/checks/b.md', CORE),
      file('.agents/checks/a.md', CORE),
      { content: '# Checks', path: '.agents/checks/README.md' },
    ]);

    expect(loaded.checks.map((check) => check.slug)).toEqual(['a', 'b']);
    expect(loaded.errors).toEqual([]);
  });

  describe('when a slug is defined in both folders', () => {
    it('runs neither and reports the slug', () => {
      const loaded = loadChecks([
        file('.agents/checks/a.md', CORE),
        file('.continue/checks/a.md', CORE),
      ]);

      expect(loaded.checks).toEqual([]);
      expect(loaded.errors.map((error) => error.slug)).toEqual(['a']);
    });
  });

  describe('when there are more than eight checks', () => {
    it('runs none and reports each', () => {
      const files = Array.from({ length: 9 }, (_, index) => {
        return file(`.agents/checks/c${index}.md`, CORE);
      });
      const loaded = loadChecks(files);

      expect(loaded.checks).toEqual([]);
      expect(loaded.errors).toHaveLength(9);
    });
  });
});
