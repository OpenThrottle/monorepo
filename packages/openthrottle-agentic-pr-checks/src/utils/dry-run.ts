/**
 * @description Dry-run wrappers: the reads stay real, every GitHub write is logged instead.
 */
import { CHECK_DIRECTORIES, OPT_IN_LABEL } from '../data/limits.ts';
import type { CheckSourceFile } from '../types/check.ts';
import type {
  CheckReporter,
  PrChecksGitHub,
  PrChecksLogger,
} from '../types/ports.ts';

/**
 * @description A reporter that posts nothing and logs what it would have posted.
 * @public
 */
export const createDryRunReporter = (
  logger: PrChecksLogger,
  annotates: boolean,
): CheckReporter => {
  return {
    annotates,
    complete: async ({ conclusion, handle, output }) => {
      logger.info(
        `[dry-run] ${handle.name}: ${conclusion}, ${output.annotations.length} annotation(s)\n${output.summary}`,
      );
    },
    start: async ({ name }) => {
      logger.info(`[dry-run] ${name}: in progress`);

      return { id: name, name, url: null };
    },
  };
};

/**
 * @description The real GitHub reads with review posting replaced by a log line per comment.
 * @public
 */
export const withDryRunReviews = (
  github: PrChecksGitHub,
  logger: PrChecksLogger,
): PrChecksGitHub => {
  return {
    ...github,
    createReview: async ({ comments }) => {
      for (const comment of comments) {
        logger.info(
          `[dry-run] review comment ${comment.path}:${comment.line}\n${comment.body}`,
        );
      }
    },
  };
};

/**
 * @description Backtest wrapper: serves `checks` (from a local folder) in place of the base commit's,
 * and presents the PR as open, ready and labelled so a merged or unlabelled PR can be measured. Only
 * for `--dry-run`: it lifts the base-commit rule that stops a PR weakening its own checks.
 * @public
 */
export const withLocalChecks = (
  github: PrChecksGitHub,
  checks: readonly { readonly content: string; readonly fileName: string }[],
): PrChecksGitHub => {
  const directory = CHECK_DIRECTORIES[0] ?? '.agents/checks';
  const files = checks.map((check): CheckSourceFile => {
    return { content: check.content, path: `${directory}/${check.fileName}` };
  });

  return {
    ...github,
    getPullRequest: async () => {
      const pr = await github.getPullRequest();
      const labels = pr.labels.includes(OPT_IN_LABEL)
        ? pr.labels
        : [...pr.labels, OPT_IN_LABEL];

      return { ...pr, draft: false, labels, state: 'open' };
    },
    listCheckFiles: async () => {
      return files;
    },
  };
};
