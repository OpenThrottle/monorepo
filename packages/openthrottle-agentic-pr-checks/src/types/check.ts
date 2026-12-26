/**
 * @description The check file shape (docs/openthrottle/agentic-pr-checks.md § 1).
 */

/**
 * @description How a failing verdict maps to a conclusion: `advisory` never turns a PR red.
 * @public
 */
export const CHECK_MODES = {
  advisory: 'advisory',
  blocking: 'blocking',
} as const;

export type CheckModesKey = keyof typeof CHECK_MODES;
/**
 * @description One of the {@link CHECK_MODES} values.
 * @public
 */
export type CheckModesValue = (typeof CHECK_MODES)[CheckModesKey];

/**
 * @description One loaded, validated check.
 * @public
 */
export interface CheckDefinition {
  /** The instruction the agent follows, frontmatter removed. */
  readonly body: string;
  readonly description: string;
  readonly ignore: readonly string[];
  readonly maxFindings: number;
  readonly mode: CheckModesValue;
  /** Per-check model alias, or `undefined` for the job's model. */
  readonly model: string | undefined;
  readonly name: string;
  readonly paths: readonly string[];
  readonly slug: string;
  /** Repo-relative path of the file the check came from. */
  readonly sourcePath: string;
  /** Unknown frontmatter keys, ignored and surfaced in the check run's summary. */
  readonly warnings: readonly string[];
}

/**
 * @description One check file as read from the base commit.
 * @public
 */
export interface CheckSourceFile {
  readonly content: string;
  /** Repo-relative, e.g. `.agents/checks/readonly-properties.md`. */
  readonly path: string;
}

/**
 * @description A file that could not become a check. The slug is `undefined` when the name itself
 * is invalid, so the error cannot be posted as a check run.
 * @public
 */
export interface CheckConfigError {
  readonly message: string;
  readonly path: string;
  readonly slug: string | undefined;
}

/**
 * @description Every check the base commit defines, plus the files that failed to load.
 * @public
 */
export interface LoadedChecks {
  readonly checks: readonly CheckDefinition[];
  readonly errors: readonly CheckConfigError[];
}
