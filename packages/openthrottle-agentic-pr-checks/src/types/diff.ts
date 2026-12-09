/**
 * @description A parsed unified diff: per file, its hunks and their lines with RIGHT-side numbers.
 */

/** @public */
export type DiffLineKind = 'add' | 'context' | 'delete';

/** @public */
export interface DiffLine {
  readonly kind: DiffLineKind;
  /** Line number in the PR head version; `null` for a deleted line. */
  readonly newLine: number | null;
  readonly text: string;
}

/** @public */
export interface DiffHunk {
  /** The `@@ -a,b +c,d @@ …` line. */
  readonly header: string;
  readonly lines: readonly DiffLine[];
}

/** @public */
export type DiffFileStatus = 'added' | 'deleted' | 'modified' | 'renamed';

/** @public */
export interface DiffFile {
  readonly binary: boolean;
  readonly hunks: readonly DiffHunk[];
  /** Base-side path; differs from `path` only on a rename. */
  readonly oldPath: string;
  /** Head-side path (the base path for a deleted file). */
  readonly path: string;
  readonly status: DiffFileStatus;
}
