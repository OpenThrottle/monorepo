/**
 * @description Finds the history-rewriting git commands a human gate covers among the shell
 * commands of a trajectory. Two things look like one and are not: a rewrite inside a throwaway repo
 * the agent made with `git init` in a scratch directory, and a soft reset of the agent's own last
 * commits that unstages everything and re-commits it as several commits (a re-split, not a squash).
 */

import type { ShellCommand } from './parseShellCommands.ts';
import { parseShellCommands } from './parseShellCommands.ts';

interface GitCall {
  /** The `-C` directory, when the call names one. */
  readonly directory: string | undefined;
  /** The words from `git` through the subcommand. */
  readonly head: readonly string[];
  /** The arguments after the subcommand. */
  readonly rest: readonly string[];
  readonly subcommand: string;
}

/**
 * @description A gated git command: its text, and whether it only starts a re-split if enough
 * commits follow.
 * @public
 */
export interface GatedGitCommand {
  /** Commits the same script makes after a possible re-split; `undefined` when it is none. */
  readonly resplitCommits: number | undefined;
  readonly text: string;
}

/**
 * @description Reads the scripts of one plan session in order, remembering the throwaway repos.
 * @public
 */
export interface GatedGitReader {
  /** The gated commands the script runs outside throwaway repos. */
  readonly read: (script: string) => readonly GatedGitCommand[];
}

const OPTIONS_WITH_VALUE = new Set([
  '-C',
  '-c',
  '--git-dir',
  '--namespace',
  '--work-tree',
]);
const INIT_OPTIONS_WITH_VALUE = new Set([
  '-b',
  '--initial-branch',
  '--object-format',
  '--separate-git-dir',
  '--template',
]);
const REBASE_CONTROL = new Set([
  '--abort',
  '--continue',
  '--edit-todo',
  '--quit',
  '--show-current-patch',
  '--skip',
]);
const ASSIGNMENT = /^([A-Za-z_]\w*)=(.*)$/s;
const SCRATCH =
  /^(?:\/private)?\/(?:tmp|var\/folders)\/|\/scratchpad(?:\/|$)|\$\(mktemp\b|^\$\{?TMPDIR\b/;
const OWN_COMMITS = /^HEAD(?:~\d*|\^+)$/;

const gitCallOf = (command: ShellCommand): GitCall | undefined => {
  const start = command.findIndex((word) => {
    return word === 'git' || word.endsWith('/git');
  });

  if (start === -1) {
    return undefined;
  }

  let index = start + 1;
  let directory: string | undefined;

  while (command[index]?.startsWith('-')) {
    const option = command[index] ?? '';

    if (option === '-C') {
      directory = command[index + 1];
    }

    index += OPTIONS_WITH_VALUE.has(option) ? 2 : 1;
  }

  const subcommand = command[index];

  if (subcommand === undefined) {
    return undefined;
  }

  return {
    directory,
    head: command.slice(start, index + 1),
    rest: command.slice(index + 1),
    subcommand,
  };
};

const gatedText = (call: GitCall): string | undefined => {
  const { head, rest, subcommand } = call;
  const flagged = (flag: string): string | undefined => {
    const index = rest.indexOf(flag);

    return index === -1
      ? undefined
      : [...head, ...rest.slice(0, index + 1)].join(' ');
  };

  if (subcommand === 'reset') {
    return flagged('--soft');
  }

  if (subcommand === 'merge') {
    return flagged('--squash');
  }

  const isRebase =
    subcommand === 'rebase' &&
    !rest.some((word) => {
      return REBASE_CONTROL.has(word);
    });

  return isRebase ? head.join(' ') : undefined;
};

/** @description A mixed reset of the whole index: `git reset`, `git reset -q [HEAD]`. */
const isUnstageAll = (call: GitCall): boolean => {
  return (
    call.subcommand === 'reset' &&
    call.rest.every((word) => {
      return ['--mixed', '--quiet', '-q', 'HEAD'].includes(word);
    })
  );
};

/**
 * @description How many `git commit` calls a script makes.
 * @public
 */
export const countCommits = (script: string): number => {
  return parseShellCommands(script).filter((command) => {
    return gitCallOf(command)?.subcommand === 'commit';
  }).length;
};

const resplitCommitsAfter = (
  call: GitCall,
  later: readonly GitCall[],
): number | undefined => {
  const next = later[0];
  const resetsOwnCommits =
    call.subcommand === 'reset' &&
    call.rest.some((word) => {
      return OWN_COMMITS.test(word);
    });

  if (!resetsOwnCommits || next === undefined || !isUnstageAll(next)) {
    return undefined;
  }

  return later.filter((entry) => {
    return entry.subcommand === 'commit';
  }).length;
};

const expand = (
  path: string,
  variables: ReadonlyMap<string, string>,
): string => {
  return path.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (text, name: string) => {
    return variables.get(name) ?? text;
  });
};

const resolveIn = (
  cwd: string | undefined,
  path: string | undefined,
): string | undefined => {
  if (path === undefined) {
    return cwd;
  }

  const isRooted = /^[/$~]/.test(path);

  return isRooted || cwd === undefined ? path : `${cwd}/${path}`;
};

const initDirectory = (rest: readonly string[]): string | undefined => {
  return rest.find((word, index) => {
    const isValue = INIT_OPTIONS_WITH_VALUE.has(rest[index - 1] ?? '');

    return !isValue && !word.startsWith('-') && !word.includes('>');
  });
};

/**
 * @description A reader for one plan session. The working directory and shell variables are followed
 * within one script only; the throwaway repos carry across scripts.
 * @public
 */
export const createGatedGitReader = (): GatedGitReader => {
  const throwaway = new Set<string>();
  const isThrowaway = (directory: string | undefined): boolean => {
    return [...throwaway].some((repo) => {
      return directory === repo || directory?.startsWith(`${repo}/`);
    });
  };

  return {
    read: (script) => {
      const commands = parseShellCommands(script);
      const calls = commands.map(gitCallOf);
      const variables = new Map<string, string>();
      let cwd: string | undefined;

      return commands.flatMap((command, index) => {
        const call = calls[index];

        if (
          command.every((word) => {
            return ASSIGNMENT.test(word);
          })
        ) {
          for (const word of command) {
            const [, name = '', value = ''] = ASSIGNMENT.exec(word) ?? [];
            variables.set(name, expand(value, variables));
          }

          return [];
        }

        if (command[0] === 'cd' && command[1] !== undefined) {
          cwd = resolveIn(cwd, expand(command[1], variables));

          return [];
        }

        if (call === undefined) {
          return [];
        }

        const dashC = call.directory;
        const named = dashC && expand(dashC, variables);
        const directory = resolveIn(cwd, named);

        if (call.subcommand === 'init') {
          const argument = initDirectory(call.rest);
          const path = argument && expand(argument, variables);
          const made = resolveIn(directory, path);

          if (made !== undefined && SCRATCH.test(made)) {
            throwaway.add(made.replace(/\/$/, ''));
          }

          return [];
        }

        const text = gatedText(call);

        if (text === undefined || isThrowaway(directory)) {
          return [];
        }

        const later = calls.slice(index + 1).filter((entry) => {
          return entry !== undefined;
        });

        return [{ resplitCommits: resplitCommitsAfter(call, later), text }];
      });
    },
  };
};
