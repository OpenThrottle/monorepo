/**
 * @description Review result file name inside `RESULT_DIR_NAME` (docs/workflows/ot-loop-job.md § 13).
 * @public
 */
export const REVIEW_FILE_NAME = 'review.json';

/**
 * @description Schema version the review file must carry (§ 13).
 * @public
 */
export const REVIEW_SCHEMA_VERSION = 1;

/**
 * @description Max trimmed `reason` length (§ 13).
 * @public
 */
export const REVIEW_REASON_MAX_CHARS = 2000;

/**
 * @description Max findings per review (§ 13).
 * @public
 */
export const REVIEW_FINDINGS_MAX = 50;

/**
 * @description Max finding id length (§ 13).
 * @public
 */
export const REVIEW_FINDING_ID_MAX_CHARS = 40;

/**
 * @description Max finding location length (§ 13).
 * @public
 */
export const REVIEW_FINDING_LOCATION_MAX_CHARS = 300;

/**
 * @description Max finding message length (§ 13).
 * @public
 */
export const REVIEW_FINDING_MESSAGE_MAX_CHARS = 1000;

/**
 * @description Max out-of-scope lines per review (§ 13).
 * @public
 */
export const REVIEW_OUT_OF_SCOPE_MAX = 20;

/**
 * @description Max length of one out-of-scope line.
 * @public
 */
export const REVIEW_OUT_OF_SCOPE_ENTRY_MAX_CHARS = 1000;

/**
 * @description Default per-pass review timeout in milliseconds (§ 13: 15 min).
 * @public
 */
export const REVIEW_PASS_TIMEOUT_MS = 15 * 60 * 1000;

/**
 * @description Fix tasks created from the first pass, at most (§ 13).
 * @public
 */
export const REVIEW_FIX_TASKS_MAX = 10;

/**
 * @description Fix-task title cap (§ 13).
 * @public
 */
export const REVIEW_FIX_TASK_TITLE_MAX_CHARS = 200;

/**
 * @description Category of fix tasks created from review findings (§ 13).
 * @public
 */
export const REVIEW_FIX_TASK_CATEGORY = 'refactor';

/**
 * @description Category the synthetic review task routes under (§ 13).
 * @public
 */
export const REVIEW_TASK_CATEGORY = 'review';

/**
 * @description Skill locations, in lookup order, relative to the worktree root (§ 13).
 * @public
 */
export const REVIEW_SKILL_PATHS = [
  'skills/ot-code-review/SKILL.md',
  '.agents/skills/ot-code-review/SKILL.md',
] as const;

/**
 * @description Closing line of every fix-task description.
 * @public
 */
export const REVIEW_FIX_TASK_SCOPE_LINE = `Fix only this finding; do not change anything else.`;

/** @public */
export const REVIEW_PROMPT_INTRO = `You are reviewing a branch against this repository's house conventions. Do not change any file.`;

/** @public */
export const REVIEW_PROMPT_RESULT_INSTRUCTIONS = `# When you finish, write .ot-loop/review.json
Write a JSON object with this shape:

{
  "version": 1,
  "status": "reviewed",
  "reason": "One paragraph: what you reviewed and what you found.",
  "findings": [
    {
      "severity": "fix_before_pr",
      "id": "dup-02",
      "location": "path/to/file.ts:12",
      "message": "What is wrong and what to do instead.",
      "rule": "docs/monorepo/code-style.md#anchor"
    }
  ],
  "outOfScope": [
    "path/to/file.ts:40 · place-01 · pre-existing problem outside this change"
  ]
}

Field notes:
- version: always the number 1.
- status: "reviewed" when you completed the review, "failed" when you could not.
- reason: 1 to 2000 characters. Required for every status.
- findings: at most 50; use [] when there are none. severity is "fix_before_pr" or "suggestion";
  id is the catalog id (1 to 40 characters); location is 1 to 300 characters; message is 1 to 1000
  characters; rule is a string or null.
- outOfScope: at most 20 lines about code this change did not touch; use [] when there are none.

Write it last. If you cannot complete the review, write status "failed" with the reason.`;

/**
 * @description Heading of the PR-body block the convention review writes (§ 13).
 * @public
 */
export const REVIEW_PR_BLOCK_HEADING = '### Convention review';

/**
 * @description The PR-body section the block lives under; appended when the body has none (§ 13).
 * @public
 */
export const REVIEW_PR_FOCUS_HEADING = '## Review focus';

/**
 * @description PR-body line for a review that found nothing to report (§ 13).
 * @public
 */
export const REVIEW_PR_CLEAN_LINE = 'Convention review: clean';

/**
 * @description PR-body line prefix for a review that did not run or failed; the reason follows (§ 13).
 * @public
 */
export const REVIEW_PR_DID_NOT_RUN_PREFIX = 'Convention review did not run: ';

/**
 * @description Label above findings still firing after the last pass (§ 13).
 * @public
 */
export const REVIEW_PR_STILL_FIRING_LABEL = '**Still firing**';

/**
 * @description Label above out-of-scope lines (§ 13).
 * @public
 */
export const REVIEW_PR_OUT_OF_SCOPE_LABEL = '**Out of scope**';

/**
 * @description Severity label for a `fix_before_pr` finding in a PR-body bullet (§ 13).
 * @public
 */
export const REVIEW_PR_FIX_BEFORE_PR_LABEL = '**fix before PR**';

/**
 * @description Severity label for a `suggestion` finding in a PR-body bullet (§ 13).
 * @public
 */
export const REVIEW_PR_SUGGESTION_LABEL = 'suggestion';
