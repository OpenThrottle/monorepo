/**
 * @description Unified-diff parsing and slicing: what a check sees and which lines it may flag.
 */
import { matchesGlob } from 'node:path';

import { ALWAYS_IGNORED_GLOBS } from '../data/limits.ts';
import type {
  DiffFile,
  DiffFileStatus,
  DiffHunk,
  DiffLine,
} from '../types/diff.ts';

const HUNK_HEADER = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

interface FileDraft {
  binary: boolean;
  hunks: DiffHunk[];
  newPath: string | undefined;
  oldPath: string | undefined;
  status: DiffFileStatus;
}

interface HunkDraft {
  header: string;
  lines: DiffLine[];
  newLine: number;
  newRemaining: number;
  oldRemaining: number;
}

const stripSidePrefix = (path: string): string | undefined => {
  if (path === '/dev/null') {
    return undefined;
  }

  const unquoted =
    path.startsWith('"') && path.endsWith('"') ? path.slice(1, -1) : path;

  return unquoted.replace(/^[ab]\//, '');
};

/** @description Splits `diff --git a/x b/y` into its two paths; only used when no `---`/`+++` follows. */
const pathsFromGitHeader = (
  line: string,
): { readonly newPath: string; readonly oldPath: string } | undefined => {
  const rest = line.slice('diff --git '.length);
  const separator = rest.indexOf(' b/');

  if (!rest.startsWith('a/') || separator === -1) {
    return undefined;
  }

  return {
    newPath: rest.slice(separator + 3),
    oldPath: rest.slice(2, separator),
  };
};

const finishFile = (draft: FileDraft): DiffFile | undefined => {
  const path = draft.newPath ?? draft.oldPath;

  if (path === undefined) {
    return undefined;
  }

  return {
    binary: draft.binary,
    hunks: draft.hunks,
    oldPath: draft.oldPath ?? path,
    path,
    status: draft.status,
  };
};

const startHunk = (line: string): HunkDraft | undefined => {
  const match = HUNK_HEADER.exec(line);

  if (match === null) {
    return undefined;
  }

  return {
    header: line,
    lines: [],
    newLine: Number(match[2]),
    newRemaining: match[3] === undefined ? 1 : Number(match[3]),
    oldRemaining: match[1] === undefined ? 1 : Number(match[1]),
  };
};

/** @description Adds one body line to an open hunk; returns false when the line is not a body line. */
const appendHunkLine = (hunk: HunkDraft, line: string): boolean => {
  const marker = line[0];
  const text = line.slice(1);

  if (marker === '+' && hunk.newRemaining > 0) {
    hunk.lines.push({ kind: 'add', newLine: hunk.newLine, text });
    hunk.newLine += 1;
    hunk.newRemaining -= 1;

    return true;
  }

  if (marker === '-' && hunk.oldRemaining > 0) {
    hunk.lines.push({ kind: 'delete', newLine: null, text });
    hunk.oldRemaining -= 1;

    return true;
  }

  if ((marker === ' ' || line === '') && hunk.newRemaining > 0) {
    hunk.lines.push({ kind: 'context', newLine: hunk.newLine, text });
    hunk.newLine += 1;
    hunk.newRemaining -= 1;
    hunk.oldRemaining -= 1;

    return true;
  }

  return false;
};

const isHunkDone = (hunk: HunkDraft): boolean => {
  return hunk.newRemaining <= 0 && hunk.oldRemaining <= 0;
};

const applyFileHeaderLine = (draft: FileDraft, line: string): void => {
  if (line.startsWith('new file mode')) {
    draft.status = 'added';
  } else if (line.startsWith('deleted file mode')) {
    draft.status = 'deleted';
  } else if (line.startsWith('rename from ')) {
    draft.oldPath = line.slice('rename from '.length);
    draft.status = 'renamed';
  } else if (line.startsWith('rename to ')) {
    draft.newPath = line.slice('rename to '.length);
    draft.status = 'renamed';
  } else if (line.startsWith('Binary files ') || line === 'GIT binary patch') {
    draft.binary = true;
  } else if (line.startsWith('--- ')) {
    draft.oldPath = stripSidePrefix(line.slice(4)) ?? draft.oldPath;
  } else if (line.startsWith('+++ ')) {
    const newPath = stripSidePrefix(line.slice(4));

    draft.newPath = newPath;
    if (newPath === undefined) {
      draft.status = 'deleted';
    }
  }
};

/**
 * @description Parses `git diff` / GitHub `application/vnd.github.diff` text. Hunk bodies are read
 * by their header counts, so a deleted line that starts `-- ` is never mistaken for a file header.
 * @public
 */
export const parseUnifiedDiff = (text: string): readonly DiffFile[] => {
  const files: DiffFile[] = [];
  let draft: FileDraft | undefined;
  let hunk: HunkDraft | undefined;

  const closeHunk = (): void => {
    if (draft !== undefined && hunk !== undefined) {
      draft.hunks.push({ header: hunk.header, lines: hunk.lines });
    }
    hunk = undefined;
  };

  const closeFile = (): void => {
    closeHunk();
    const file = draft === undefined ? undefined : finishFile(draft);

    if (file !== undefined) {
      files.push(file);
    }
    draft = undefined;
  };

  for (const line of text.split(/\r?\n/)) {
    if (hunk !== undefined && !isHunkDone(hunk) && appendHunkLine(hunk, line)) {
      continue;
    }

    if (line.startsWith('diff --git ')) {
      closeFile();
      const paths = pathsFromGitHeader(line);

      draft = {
        binary: false,
        hunks: [],
        newPath: paths?.newPath,
        oldPath: paths?.oldPath,
        status: 'modified',
      };
      continue;
    }

    if (draft === undefined || line.startsWith('\\')) {
      continue;
    }

    const next = startHunk(line);

    if (next !== undefined) {
      closeHunk();
      hunk = next;
      continue;
    }

    if (hunk === undefined) {
      applyFileHeaderLine(draft, line);
    }
  }

  closeFile();

  return files;
};

/**
 * @description Added plus deleted lines across the files, the measure the diff-size budget uses.
 * @public
 */
export const countChangedLines = (files: readonly DiffFile[]): number => {
  return files.reduce((total, file) => {
    const changed = file.hunks
      .flatMap((hunk) => hunk.lines)
      .filter((line) => line.kind !== 'context').length;

    return total + changed;
  }, 0);
};

const matchesAny = (path: string, globs: readonly string[]): boolean => {
  return globs.some((glob) => matchesGlob(path, glob));
};

/**
 * @description True when generated output no check may see. Applied before any check's own globs.
 * @public
 */
export const isAlwaysIgnored = (path: string): boolean => {
  return matchesAny(path, ALWAYS_IGNORED_GLOBS);
};

/**
 * @description The files a check sees: matching `paths`, not matching `ignore` or the generated
 * globs, and not deleted or binary (neither has a head line to flag).
 * @public
 */
export const sliceDiffForCheck = (
  files: readonly DiffFile[],
  scope: {
    readonly ignore: readonly string[];
    readonly paths: readonly string[];
  },
): readonly DiffFile[] => {
  return files.filter((file) => {
    if (file.status === 'deleted' || file.binary || file.hunks.length === 0) {
      return false;
    }

    if (isAlwaysIgnored(file.path) || matchesAny(file.path, scope.ignore)) {
      return false;
    }

    return matchesAny(file.path, scope.paths);
  });
};

/**
 * @description Head-side line number → text for every added line of a file.
 * @public
 */
export const addedLinesOf = (file: DiffFile): ReadonlyMap<number, string> => {
  const added = new Map<number, string>();

  for (const line of file.hunks.flatMap((hunk) => hunk.lines)) {
    if (line.kind === 'add' && line.newLine !== null) {
      added.set(line.newLine, line.text);
    }
  }

  return added;
};

/**
 * @description Head-side line number → text for every added or context line the diff shows.
 * @public
 */
export const visibleLinesOf = (file: DiffFile): ReadonlyMap<number, string> => {
  const visible = new Map<number, string>();

  for (const line of file.hunks.flatMap((hunk) => hunk.lines)) {
    if (line.newLine !== null) {
      visible.set(line.newLine, line.text);
    }
  }

  return visible;
};

const renderLine = (line: DiffLine): string => {
  if (line.kind === 'delete') {
    return `-       | ${line.text}`;
  }

  const marker = line.kind === 'add' ? '+' : ' ';

  return `${marker} ${String(line.newLine).padStart(5)} | ${line.text}`;
};

/**
 * @description Renders files for the agent with each head line's number in a gutter, so a finding
 * can cite the exact `line` without counting hunk offsets. Deleted lines carry no number.
 * @public
 */
export const renderDiffForPrompt = (files: readonly DiffFile[]): string => {
  return files
    .map((file) => {
      const isRenamed = file.status === 'renamed';
      const heading = isRenamed
        ? `=== ${file.path} (renamed from ${file.oldPath})`
        : `=== ${file.path} (${file.status})`;
      const hunks = file.hunks.map((hunk) => {
        return [hunk.header, ...hunk.lines.map(renderLine)].join('\n');
      });

      return [heading, ...hunks].join('\n');
    })
    .join('\n\n');
};
