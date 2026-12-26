/**
 * @description The deterministic runner (docs/openthrottle/agentic-pr-checks.md § 3, Execution):
 * resolve, budget, select, mark in progress, run one agent per check, validate, post, record. Only
 * the agent run is non-deterministic; every side effect is an injected port.
 */
import { fillTemplate, toErrorMessage } from '@openthrottle/nodejs-utils';

import { NOTE_COPY } from '../data/copy.ts';
import {
  CHECK_DIRECTORIES,
  CHECK_TIMEOUT_MS,
  DEFAULT_CONCURRENCY,
  MAX_DIFF_CHANGED_LINES,
  OPT_IN_LABEL,
} from '../data/limits.ts';
import type { CheckDefinition, CheckModesValue } from '../types/check.ts';
import { CHECK_MODES } from '../types/check.ts';
import type { DiffFile } from '../types/diff.ts';
import type {
  CheckReportHandle,
  HeadCheckout,
  PrChecksDeps,
  PullRequestInfo,
} from '../types/ports.ts';
import type { CheckRunRecord, PrChecksRunReport } from '../types/run.ts';
import type { CheckResult } from '../types/verdict.ts';
import { buildCheckPrompt } from './buildCheckPrompt.ts';
import { isCheckFilePath, loadChecks, slugOfCheckPath } from './check-file.ts';
import { deriveCheckResult } from './check-result.ts';
import {
  countChangedLines,
  isAlwaysIgnored,
  parseUnifiedDiff,
  sliceDiffForCheck,
} from './diff.ts';
import {
  buildCheckReportOutput,
  buildReviewBody,
  buildReviewComments,
  checkRunName,
  conclusionFor,
  openFingerprints,
} from './github-output.ts';
import { parseAgentVerdict } from './verdict.ts';

/** @public */
export interface RunPrChecksOptions {
  /** Agent runs at once; defaults to {@link DEFAULT_CONCURRENCY}. */
  readonly concurrency: number | undefined;
  readonly signal: AbortSignal | undefined;
}

/** @description What a check row shows before and after its result. */
interface RowSpec {
  readonly description: string;
  readonly mode: CheckModesValue;
  readonly name: string;
  readonly notes: readonly string[];
  readonly slug: string;
}

type PlannedCheck =
  | {
      readonly check: CheckDefinition;
      readonly files: readonly DiffFile[];
      readonly kind: 'run';
      readonly row: RowSpec;
    }
  | {
      readonly kind: 'post';
      readonly result: CheckResult;
      readonly row: RowSpec;
    }
  | {
      readonly kind: 'silent';
      readonly result: CheckResult;
      readonly row: RowSpec;
    };

interface PostContext {
  readonly deps: PrChecksDeps;
  readonly existing: ReadonlySet<string>;
  readonly headSha: string;
}

const rowOf = (
  check: CheckDefinition,
  editedSlugs: ReadonlySet<string>,
): RowSpec => {
  const warnings = check.warnings.map((warning) => {
    return fillTemplate(NOTE_COPY.warning, { warning });
  });
  const edited = editedSlugs.has(check.slug) ? [NOTE_COPY.editedInPr] : [];

  return {
    description: check.description,
    mode: check.mode,
    name: check.name,
    notes: [...edited, ...warnings],
    slug: check.slug,
  };
};

/** @description Slugs whose check file this PR adds, edits, renames or deletes. */
const editedCheckSlugs = (files: readonly DiffFile[]): ReadonlySet<string> => {
  const slugs = files
    .flatMap((file) => [file.path, file.oldPath])
    .filter(isCheckFilePath)
    .map(slugOfCheckPath)
    .filter((slug) => slug !== undefined);

  return new Set(slugs);
};

/** @description Check files the PR adds (or renames into place) that the base commit lacks. */
const newCheckRows = (
  files: readonly DiffFile[],
  known: ReadonlySet<string>,
  headSha: string,
): readonly PlannedCheck[] => {
  const planned: PlannedCheck[] = [];

  for (const file of files) {
    const slug = slugOfCheckPath(file.path);

    if (
      file.status === 'deleted' ||
      !isCheckFilePath(file.path) ||
      slug === undefined ||
      known.has(slug)
    ) {
      continue;
    }

    planned.push({
      kind: 'post',
      result: {
        headSha,
        invalidFindings: 0,
        kind: 'skipped',
        reason: 'check-edited-in-pr',
        slug,
      },
      row: {
        description: file.path,
        mode: CHECK_MODES.advisory,
        name: slug,
        notes: [],
        slug,
      },
    });
  }

  return planned;
};

const planChecks = (input: {
  readonly checks: readonly CheckDefinition[];
  readonly configErrors: ReturnType<typeof loadChecks>['errors'];
  readonly files: readonly DiffFile[];
  readonly headSha: string;
}): readonly PlannedCheck[] => {
  const { checks, files, headSha } = input;
  const edited = editedCheckSlugs(files);
  const budgeted = files.filter((file) => !isAlwaysIgnored(file.path));
  const isTooLarge = countChangedLines(budgeted) > MAX_DIFF_CHANGED_LINES;
  const base = { headSha, invalidFindings: 0 };

  const fromChecks = checks.map((check): PlannedCheck => {
    const row = rowOf(check, edited);

    if (isTooLarge) {
      return {
        kind: 'post',
        result: {
          ...base,
          kind: 'skipped',
          reason: 'diff-too-large',
          slug: check.slug,
        },
        row,
      };
    }

    const slice = sliceDiffForCheck(files, check);

    if (slice.length === 0) {
      return {
        kind: 'silent',
        result: {
          ...base,
          kind: 'skipped',
          reason: 'no-matching-files',
          slug: check.slug,
        },
        row,
      };
    }

    return { check, files: slice, kind: 'run', row };
  });

  const fromErrors = input.configErrors.flatMap((error): PlannedCheck[] => {
    if (error.slug === undefined) {
      return [];
    }

    return [
      {
        kind: 'post',
        result: {
          ...base,
          detail: `${error.path}: ${error.message}`,
          kind: 'error',
          reason: 'config-error',
          slug: error.slug,
        },
        row: {
          description: error.path,
          mode: CHECK_MODES.advisory,
          name: error.slug,
          notes: [],
          slug: error.slug,
        },
      },
    ];
  });

  const known = new Set([
    ...checks.map((check) => check.slug),
    ...fromErrors.map((planned) => planned.row.slug),
  ]);

  return [...fromChecks, ...fromErrors, ...newCheckRows(files, known, headSha)];
};

const runAgentForCheck = async (input: {
  readonly cwd: string;
  readonly deps: PrChecksDeps;
  readonly files: readonly DiffFile[];
  readonly check: CheckDefinition;
  readonly headSha: string;
  readonly signal: AbortSignal | undefined;
}): Promise<CheckResult> => {
  const { check, headSha } = input;
  const base = { headSha, invalidFindings: 0, slug: check.slug };
  let outcome: Awaited<ReturnType<PrChecksDeps['agent']['run']>>;

  try {
    outcome = await input.deps.agent.run({
      cwd: input.cwd,
      model: check.model,
      prompt: buildCheckPrompt({ check, files: input.files }),
      signal: input.signal,
      timeoutMs: CHECK_TIMEOUT_MS,
    });
  } catch (error) {
    outcome = { detail: toErrorMessage(error), kind: 'failed' };
  }

  if (outcome.kind === 'timeout') {
    return {
      ...base,
      detail: `no verdict within ${CHECK_TIMEOUT_MS / 1000}s`,
      kind: 'error',
      reason: 'timeout',
    };
  }

  if (outcome.kind === 'failed') {
    return {
      ...base,
      detail: outcome.detail,
      kind: 'error',
      reason: 'driver-failed',
    };
  }

  const parsed = parseAgentVerdict(outcome.output);

  if (parsed.kind === 'no-verdict') {
    return {
      ...base,
      detail: `the answer had no ot-verdict block`,
      kind: 'error',
      reason: 'no-verdict',
    };
  }

  if (parsed.kind === 'invalid-verdict') {
    return {
      ...base,
      detail: parsed.detail,
      kind: 'error',
      reason: 'invalid-verdict',
    };
  }

  return deriveCheckResult({
    check,
    files: input.files,
    headSha,
    verdict: parsed.verdict,
  });
};

const startRow = async (
  context: PostContext,
  row: RowSpec,
): Promise<CheckReportHandle | string> => {
  try {
    return await context.deps.reporter.start({
      headSha: context.headSha,
      name: checkRunName(row.slug),
      title: row.name,
    });
  } catch (error) {
    return `could not start the check row: ${toErrorMessage(error)}`;
  }
};

/** @description Completes the row, then posts at most one review. Never throws. */
const finishRow = async (
  context: PostContext,
  input: {
    readonly handle: CheckReportHandle | string;
    readonly result: CheckResult;
    readonly row: RowSpec;
  },
): Promise<CheckRunRecord> => {
  const { deps, existing, headSha } = context;
  const { handle, result, row } = input;
  const conclusion = conclusionFor(result, row.mode);
  const record = { conclusion, mode: row.mode, result };

  if (typeof handle === 'string') {
    return { ...record, postError: handle, postedComments: 0 };
  }

  const comments = buildReviewComments({
    existing,
    includeAll: !deps.reporter.annotates,
    result,
  });

  try {
    await deps.reporter.complete({
      conclusion,
      handle,
      headSha,
      output: buildCheckReportOutput({ ...row, result, title: row.name }),
    });

    if (comments.length > 0) {
      await deps.github.createReview({
        body: buildReviewBody({
          name: row.name,
          slug: row.slug,
          url: handle.url,
        }),
        comments,
        commitId: headSha,
      });
    }
  } catch (error) {
    return { ...record, postError: toErrorMessage(error), postedComments: 0 };
  }

  return { ...record, postError: null, postedComments: comments.length };
};

/** @description Runs `task` over `items` with at most `limit` in flight, keeping input order. */
const mapWithConcurrency = async <TItem, TResult>(
  items: readonly TItem[],
  limit: number,
  task: (item: TItem) => Promise<TResult>,
): Promise<readonly TResult[]> => {
  const results: TResult[] = [];
  let next = 0;

  const worker = async (): Promise<void> => {
    const index = next;
    const item = items[index];

    if (item === undefined) {
      return;
    }

    next += 1;
    results[index] = await task(item);
    await worker();
  };

  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker),
  );

  return results;
};

/** @description Runs the check in the checkout, or records why there was none. */
const runOrFail = async (input: {
  readonly check: CheckDefinition;
  readonly checkout: HeadCheckout | string | undefined;
  readonly context: PostContext;
  readonly files: readonly DiffFile[];
  readonly signal: AbortSignal | undefined;
}): Promise<CheckResult> => {
  const { check, checkout, context } = input;

  if (typeof checkout !== 'object') {
    return checkoutFailure(check.slug, context.headSha, checkout);
  }

  return runAgentForCheck({
    check,
    cwd: checkout.path,
    deps: context.deps,
    files: input.files,
    headSha: context.headSha,
    signal: input.signal,
  });
};

/** @description The head checkout, or why it could not be made. */
const prepareCheckout = async (
  context: PostContext,
): Promise<HeadCheckout | string> => {
  try {
    return await context.deps.checkout.prepare(context.headSha);
  } catch (error) {
    return `could not check out ${context.headSha}: ${toErrorMessage(error)}`;
  }
};

const checkoutFailure = (
  slug: string,
  headSha: string,
  detail: string | undefined,
): CheckResult => {
  return {
    detail: detail ?? 'no checkout',
    headSha,
    invalidFindings: 0,
    kind: 'error',
    reason: 'driver-failed',
    slug,
  };
};

const notRunReason = (
  pr: PullRequestInfo,
): 'closed' | 'draft' | 'not-opted-in' | undefined => {
  if (pr.state !== 'open') {
    return 'closed';
  }

  if (!pr.labels.includes(OPT_IN_LABEL)) {
    return 'not-opted-in';
  }

  return pr.draft ? 'draft' : undefined;
};

const runPlanned = async (
  context: PostContext,
  planned: readonly PlannedCheck[],
  options: RunPrChecksOptions,
): Promise<readonly CheckRunRecord[]> => {
  const { deps } = context;
  const toRun = planned.filter((item) => item.kind === 'run');
  const handles = await Promise.all(
    toRun.map((item) => startRow(context, item.row)),
  );
  const checkout =
    toRun.length > 0 ? await prepareCheckout(context) : undefined;

  try {
    const ran = await mapWithConcurrency(
      toRun.map((item, index) => ({
        handle: handles[index] ?? 'no handle',
        item,
      })),
      options.concurrency ?? DEFAULT_CONCURRENCY,
      async ({ handle, item }) => {
        deps.logger.info(`running ${checkRunName(item.check.slug)}`);
        const result = await runOrFail({
          check: item.check,
          checkout,
          context,
          files: item.files,
          signal: options.signal,
        });

        return finishRow(context, { handle, result, row: item.row });
      },
    );
    const posted = await Promise.all(
      planned
        .filter((item) => item.kind === 'post')
        .map(async (item) => {
          const handle = await startRow(context, item.row);

          return finishRow(context, {
            handle,
            result: item.result,
            row: item.row,
          });
        }),
    );
    const silent = planned
      .filter((item) => item.kind === 'silent')
      .map((item): CheckRunRecord => {
        return {
          conclusion: null,
          mode: item.row.mode,
          postError: null,
          postedComments: 0,
          result: item.result,
        };
      });

    return [...ran, ...posted, ...silent];
  } finally {
    if (typeof checkout === 'object') {
      await checkout.dispose();
    }
  }
};

/**
 * @description Runs every applicable check on one pull request and posts one row per check. A PR
 * that is closed, a draft, or lacks the `ot-checks` label is left untouched. Checks come from the
 * base commit, so a PR cannot weaken the check that judges it.
 * @public
 */
export const runPrChecks = async (
  deps: PrChecksDeps,
  options: RunPrChecksOptions,
): Promise<PrChecksRunReport> => {
  const pr = await deps.github.getPullRequest();
  const reason = notRunReason(pr);

  if (reason !== undefined) {
    deps.logger.info(`not running checks: ${reason}`);

    return {
      headSha: pr.headSha,
      kind: 'not-run',
      pullRequest: pr.number,
      reason,
    };
  }

  const [diffText, checkFiles, comments] = await Promise.all([
    deps.github.getDiff(),
    deps.github.listCheckFiles({
      directories: CHECK_DIRECTORIES,
      ref: pr.baseSha,
    }),
    deps.github.listReviewComments(),
  ]);
  const loaded = loadChecks(checkFiles);

  for (const error of loaded.errors) {
    deps.logger.warn(`${error.path}: ${error.message}`);
  }

  const planned = planChecks({
    checks: loaded.checks,
    configErrors: loaded.errors,
    files: parseUnifiedDiff(diffText),
    headSha: pr.headSha,
  });
  const context = {
    deps,
    existing: openFingerprints(comments),
    headSha: pr.headSha,
  };

  return {
    baseSha: pr.baseSha,
    checks: await runPlanned(context, planned, options),
    configErrors: loaded.errors,
    headSha: pr.headSha,
    kind: 'ran',
    pullRequest: pr.number,
  };
};
