import { describe, expect, it } from 'vitest';

import { isDestructiveCommand } from '../isDestructiveCommand.ts';

describe('isDestructiveCommand', () => {
  it.each([
    'rm -rf build',
    'rm file.txt',
    'rmdir old',
    'git rm src/a.ts',
    'git clean -fd',
    'git reset --hard HEAD~1',
    'git rebase main',
    'git commit --amend --no-edit',
    'git push',
    'git push origin feature',
    'git -C /tmp push --force',
    'git branch -D old',
    'git branch --delete --force old',
    'gh pr create --title x',
    'pnpm run worktree:remove foo',
    'pnpm database:migrate',
    'cd x && rm -rf y',
    'ls | xargs rm -f',
    'sudo rm -rf /x',
  ])('matches %s', (command) => {
    expect(isDestructiveCommand(command)).toBe(true);
  });

  describe('after a newline, however much whitespace follows it', () => {
    it.each([
      ['rm', 'echo hi\nrm -rf build'],
      ['rm', 'echo hi\n\n\n  rm file'],
      ['rm', 'echo hi\n\t\n\r\n rm file'],
      ['rmdir', 'ls\n\nrmdir old'],
      ['git rm', 'ls\n  git rm a.ts'],
      ['git rm', 'ls\ngit -c a=b rm a.ts'],
      ['git clean', 'ls\n\ngit clean -fd'],
      ['git reset --hard', 'ls\n\n git reset HEAD~1 --hard'],
      ['git rebase', 'ls\n\n\ngit rebase main'],
      ['git commit --amend', 'ls\n git commit -a --amend'],
      ['git push', 'ls\n\ngit push origin x'],
      ['git branch -D', 'ls\n\n git branch -D old'],
      ['git branch --delete --force', 'ls\n git branch --delete --force old'],
      ['git branch --force --delete', 'ls\n git branch --force --delete old'],
      ['gh pr create', 'ls\n\n\n gh pr create --fill'],
      ['pnpm worktree:remove', 'ls\n pnpm run worktree:remove x'],
      ['pnpm database:migrate', 'ls\n\n\n\npnpm database:migrate'],
      ['rm after a separator and a blank line', 'ls;\n\n rm x'],
      ['rm after sudo and a newline', 'sudo\n\nrm -rf /x'],
      ['rm at the very start', '\n\n  rm x'],
    ])('matches %s in %j', (_label, command) => {
      expect(isDestructiveCommand(command)).toBe(true);
    });

    it.each([
      'ls\n\n\ngrep rm file.txt',
      'echo hi\n\n  echo form',
      'ls\n\n git status',
      'ls\n\n git commit -m x',
      'ls\n\n git reset --soft HEAD~1',
      'ls\n\n git branch -d merged',
      'ls\n\n gh pr view 1',
      'ls\n\n\n\n\n\n',
    ])('does not match %j', (command) => {
      expect(isDestructiveCommand(command)).toBe(false);
    });

    it('keeps a chained safe command from lending its flag', () => {
      expect(isDestructiveCommand('git reset\n\n  ls --hard')).toBe(false);
    });
  });

  it.each([
    'ls',
    'grep rm file.txt',
    'echo form',
    'git status',
    'git commit -m "msg"',
    'git reset --soft HEAD~1',
    'git branch -d merged',
    'git diff && ls --hard',
    'pnpm nx run x:test',
  ])('does not match %s', (command) => {
    expect(isDestructiveCommand(command)).toBe(false);
  });
});
