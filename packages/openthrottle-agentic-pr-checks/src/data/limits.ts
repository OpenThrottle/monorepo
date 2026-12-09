/**
 * @description Fixed limits and names of the agentic PR checks (docs/openthrottle/agentic-pr-checks.md).
 */

/** @description The PR label that opts a pull request in. */
export const OPT_IN_LABEL = 'ot-checks';

/** @description Every check run's name starts with this, then the slug. */
export const CHECK_RUN_NAME_PREFIX = 'ot-check/';

/** @description Folders read for check files, canonical first. */
export const CHECK_DIRECTORIES: readonly string[] = [
  '.agents/checks',
  '.continue/checks',
];

/** @description File names in a check folder that are never checks. */
export const RESERVED_CHECK_FILE_NAMES: ReadonlySet<string> = new Set([
  'README.md',
  '_template.md',
]);

/** @description Generated output no check ever sees, whatever its `ignore` says. */
export const ALWAYS_IGNORED_GLOBS: readonly string[] = [
  '**/__generated__/**',
  '**/schema.gql',
  '**/pnpm-lock.yaml',
  '**/package-lock.json',
  '**/yarn.lock',
];

/** @description Past this many changed lines every check is skipped as `diff-too-large`. */
export const MAX_DIFF_CHANGED_LINES = 2000;

/** @description More checks than this in one repository is a configuration error. */
export const MAX_CHECKS = 8;

/** @description Wall-clock limit of one check's agent run. */
export const CHECK_TIMEOUT_MS = 5 * 60 * 1000;

/** @description Checks run at once when the caller does not say. */
export const DEFAULT_CONCURRENCY = 3;

export const CHECK_LIMITS = {
  descriptionMaxLength: 300,
  findingMessageMaxLength: 600,
  globsMax: 32,
  maxFindingsDefault: 10,
  maxFindingsMax: 25,
  nameMaxLength: 80,
  summaryMaxLength: 500,
} as const;

export type CheckLimitsKey = keyof typeof CHECK_LIMITS;
export type CheckLimitsValue = (typeof CHECK_LIMITS)[CheckLimitsKey];

/** @description Model aliases a check may name. Haiku is deliberately absent. */
export const CHECK_MODEL_ALIASES: readonly string[] = [
  'fable',
  'opus',
  'sonnet',
];

/** @description The fenced-block info string the agent ends its answer with. */
export const VERDICT_FENCE = 'ot-verdict';

/** @description Hidden marker carried by every review comment, so a later push can find it. */
export const FINGERPRINT_MARKER_PREFIX = '<!-- ot-check-fingerprint:';
