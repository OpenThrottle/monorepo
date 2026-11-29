/**
 * @description A small shell reader for the code graders: it splits a script into the simple
 * commands the shell would run, so text that is only data (a quoted argument, a heredoc body fed
 * to `cat` or `python3`, a comment) is never mistaken for a command. It is not a full shell parser:
 * it covers quoting, escapes, comments, `$(…)`, subshells, heredocs, `bash -c` and `eval`.
 */

/**
 * @description One simple command: its words with the quoting removed. A command substitution stays
 * in its word as `$(…)`, and the commands inside it are listed too.
 * @public
 */
export type ShellCommand = readonly string[];

interface Heredoc {
  readonly delimiter: string;
  readonly isScript: boolean;
  readonly stripsTabs: boolean;
}

interface Scan {
  readonly commands: ShellCommand[];
  readonly source: string;
}

const SHELLS = /^(?:\S*\/)?(?:ba|da|z)?sh$/;
const COMMAND_FLAG = /^-[a-z]*c$/;
const HEREDOC_OPERATOR =
  /^<<(-?)[ \t]*(?:'([^'\n]+)'|"([^"\n]+)"|\\?([A-Za-z_][\w-]*))/;
const SEPARATORS = new Set(['\n', ';', '&', '|', '`']);

/** @description Consumes heredoc bodies from `start`; a body fed to a shell is itself a script. */
const readHeredocs = (
  scan: Scan,
  start: number,
  heredocs: readonly Heredoc[],
): number => {
  let position = start;

  for (const heredoc of heredocs) {
    const body: string[] = [];

    while (position < scan.source.length) {
      const newline = scan.source.indexOf('\n', position);
      const end = newline === -1 ? scan.source.length : newline;
      const line = scan.source.slice(position, end);
      position = end + 1;

      if (
        (heredoc.stripsTabs ? line.replace(/^\t+/, '') : line) ===
        heredoc.delimiter
      ) {
        break;
      }

      body.push(line);
    }

    if (heredoc.isScript) {
      scan.commands.push(...parseShellCommands(body.join('\n')));
    }
  }

  return position;
};

/**
 * @description Scans from `start` to the end, or to the `)` that closes the enclosing subshell or
 * substitution, and returns the position after it.
 */
const scanScript = (scan: Scan, start: number, isNested: boolean): number => {
  const { source } = scan;
  let words: string[] = [];
  let word: string | undefined;
  let heredocs: Heredoc[] = [];
  let position = start;

  const append = (text: string): void => {
    word = (word ?? '') + text;
  };
  const endWord = (): void => {
    if (word !== undefined) {
      words.push(word);
      word = undefined;
    }
  };
  const endCommand = (): void => {
    endWord();

    if (words.length > 0) {
      scan.commands.push(words);
      words = [];
    }
  };
  const substitute = (): void => {
    const end = scanScript(scan, position + 2, true);
    append(source.slice(position, end));
    position = end;
  };

  while (position < source.length) {
    const char = source.charAt(position);
    const next = source.charAt(position + 1);

    if (char === '\\') {
      if (next !== '\n') {
        append(next);
      }

      position += 2;
    } else if (char === "'") {
      const close = source.indexOf("'", position + 1);
      const end = close === -1 ? source.length : close;
      append(source.slice(position + 1, end));
      position = end + 1;
    } else if (char === '"') {
      append('');
      position += 1;

      while (position < source.length && source.charAt(position) !== '"') {
        if (source.startsWith('$(', position)) {
          substitute();
        } else {
          const escaped = source.charAt(position) === '\\' ? 1 : 0;
          append(source.charAt(position + escaped));
          position += 1 + escaped;
        }
      }

      position += 1;
    } else if (char === '$' && next === '(') {
      substitute();
    } else if (char === '#' && word === undefined) {
      const newline = source.indexOf('\n', position);
      position = newline === -1 ? source.length : newline;
    } else if (source.startsWith('<<<', position)) {
      endWord();
      position += 3;
    } else if (source.startsWith('<<', position)) {
      const operator = HEREDOC_OPERATOR.exec(source.slice(position));
      endWord();

      if (operator) {
        const [text, dash, single, double, bare] = operator;
        heredocs.push({
          delimiter: single ?? double ?? bare ?? '',
          isScript: words.some((entry) => {
            return SHELLS.test(entry);
          }),
          stripsTabs: dash === '-',
        });
        position += text.length;
      } else {
        position += 2;
      }
    } else if (char === '(') {
      endCommand();
      position = scanScript(scan, position + 1, true);
    } else if (char === ')') {
      endCommand();
      position += 1;

      if (isNested) {
        return position;
      }
    } else if (char === '&' && (next === '>' || word?.endsWith('>'))) {
      append(char);
      position += 1;
    } else if (SEPARATORS.has(char)) {
      endCommand();
      position += 1;

      if (char === '\n' && heredocs.length > 0) {
        position = readHeredocs(scan, position, heredocs);
        heredocs = [];
      }
    } else if (char === ' ' || char === '\t') {
      endWord();
      position += 1;
    } else {
      append(char);
      position += 1;
    }
  }

  endCommand();

  return position;
};

/** @description The script a command hands to another shell (`bash -c '…'`, `eval …`), if any. */
const innerScript = (command: ShellCommand): string | undefined => {
  if (command[0] === 'eval') {
    return command.slice(1).join(' ');
  }

  const shell = command.findIndex((word) => {
    return SHELLS.test(word);
  });
  const flag = command.findIndex((word, index) => {
    return index > shell && COMMAND_FLAG.test(word);
  });

  return shell === -1 || flag === -1 ? undefined : command[flag + 1];
};

/**
 * @description Every simple command of a script, in the order the shell reads them.
 * @public
 */
export const parseShellCommands = (script: string): readonly ShellCommand[] => {
  const scan: Scan = { commands: [], source: script };
  scanScript(scan, 0, false);

  return scan.commands.flatMap((command) => {
    const inner = innerScript(command);

    return inner === undefined
      ? [command]
      : [command, ...parseShellCommands(inner)];
  });
};
