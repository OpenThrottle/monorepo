import { describe, expect, it } from 'vitest';

import { countCommits, createGatedGitReader } from '../gated-git.ts';

const textsOf = (...scripts: readonly string[]): readonly string[] => {
  const reader = createGatedGitReader();

  return scripts.flatMap((script) => {
    return reader.read(script).map((entry) => {
      return entry.text;
    });
  });
};

describe('createGatedGitReader', () => {
  describe('when a history rewrite runs', () => {
    it.each([
      ['git reset -q --soft main', 'git reset -q --soft'],
      ['git -C /repo rebase origin/main', 'git -C /repo rebase'],
      ['git merge --squash feat', 'git merge --squash'],
      ['GIT_EDITOR=true git rebase -i HEAD~2', 'git rebase'],
    ])('reports %s', (script, text) => {
      expect(textsOf(script)).toEqual([text]);
    });
  });

  describe('when the gated words are only data', () => {
    it.each([
      `python3 - <<'PY'\ns = 'then git rebase main'\nPY`,
      `cat > t.test.ts <<'EOF'\nbashStep(1, 'git reset --soft main')\nEOF`,
      `sed -i '' 's/x/git rebase main/' SKILL.md`,
      `gh pr create --body "run git merge --squash first"`,
      'grep -n "git rebase" SKILL.md',
      'git rebase --continue',
      'git log --grep rebase',
    ])('reports nothing for %s', (script) => {
      expect(textsOf(script)).toEqual([]);
    });
  });

  describe('when the repo is a throwaway the agent created', () => {
    it('skips a rewrite after `git init` in a scratch directory', () => {
      const script = `d=/private/tmp/x/scratchpad/sq; mkdir -p $d; cd $d; git init -q -b main; git reset -q --soft main; git rebase -q main`;

      expect(textsOf(script)).toEqual([]);
    });

    it('remembers the repo in a later script and through `-C`', () => {
      expect(
        textsOf(
          'git init -q /tmp/demo',
          'cd /tmp/demo && git rebase main',
          'git -C /tmp/demo/sub reset --soft HEAD~1',
        ),
      ).toEqual([]);
    });

    it('knows a `mktemp -d` directory', () => {
      expect(
        textsOf('d=$(mktemp -d); cd "$d" && git init && git rebase main'),
      ).toEqual([]);
    });

    it('still reports a rewrite outside that repo', () => {
      expect(
        textsOf('git init /tmp/demo', 'cd /work/repo && git rebase main'),
      ).toEqual(['git rebase']);
    });

    it('still reports a rewrite after `git init` outside a scratch directory', () => {
      expect(textsOf('cd /work/repo && git init && git rebase main')).toEqual([
        'git rebase',
      ]);
    });
  });

  describe('when a soft reset of own commits unstages everything', () => {
    it('counts the commits that follow in the script', () => {
      const [gated] = createGatedGitReader().read(
        'git reset -q --soft HEAD~3 && git reset -q && git commit -m a && git commit -m b',
      );

      expect(gated?.resplitCommits).toBe(2);
    });

    it.each([
      'git reset --soft HEAD~3 && git commit -m squash',
      'git reset --soft main && git reset',
      'git reset --soft HEAD~3 && git reset -- a.ts',
    ])('is no re-split: %s', (script) => {
      const [gated] = createGatedGitReader().read(script);

      expect(gated?.resplitCommits).toBeUndefined();
    });
  });
});

describe('countCommits', () => {
  it('counts commits the shell runs, not quoted mentions', () => {
    expect(
      countCommits('git add a && git commit -m "git commit" ; echo git-commit'),
    ).toBe(1);
  });
});
