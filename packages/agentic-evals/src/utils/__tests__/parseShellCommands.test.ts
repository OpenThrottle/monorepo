import { describe, expect, it } from 'vitest';

import { parseShellCommands } from '../parseShellCommands.ts';

describe('parseShellCommands', () => {
  it('splits on separators and removes quoting', () => {
    expect(
      parseShellCommands(`cd "a dir" && git commit -m 'x; y' | tail -1\nls`),
    ).toEqual([
      ['cd', 'a dir'],
      ['git', 'commit', '-m', 'x; y'],
      ['tail', '-1'],
      ['ls'],
    ]);
  });

  it('drops comments and keeps redirections in one command', () => {
    expect(parseShellCommands('ls 2>&1 # git rebase main')).toEqual([
      ['ls', '2>&1'],
    ]);
  });

  it('joins a continued line', () => {
    expect(parseShellCommands('git \\\n  status')).toEqual([['git', 'status']]);
  });

  describe('when a heredoc feeds a program that only reads text', () => {
    it('drops the body and reads what follows it', () => {
      const script = `cat > a.md <<'EOF'\nit's \`git rebase\`\nEOF\ngit status`;

      expect(parseShellCommands(script)).toEqual([
        ['cat', '>', 'a.md'],
        ['git', 'status'],
      ]);
    });

    it('drops a tab-indented body inside a quoted substitution', () => {
      const script = `git commit -m "$(cat <<-EOF\n\tgit rebase\n\tEOF\n)"\nls`;
      const commands = parseShellCommands(script);

      expect(commands).toHaveLength(3);
      expect(commands.at(-1)).toEqual(['ls']);
      expect(commands).not.toContainEqual(['git', 'rebase']);
    });
  });

  describe('when text is handed to another shell', () => {
    it.each([
      `bash <<'EOF'\ngit rebase main\nEOF`,
      `bash -lc 'git rebase main'`,
      `eval "git rebase main"`,
      `x="$(git rebase main)"`,
      `(git rebase main)`,
    ])('lists the command inside %s', (script) => {
      expect(parseShellCommands(script)).toContainEqual([
        'git',
        'rebase',
        'main',
      ]);
    });
  });
});
