import {
  REVIEW_PROMPT_INTRO,
  REVIEW_PROMPT_RESULT_INSTRUCTIONS,
} from '../data/review.ts';

/** @public */
export interface BuildReviewPromptInput {
  readonly mergeBase: string;
  readonly skillPath: string;
}

/**
 * @description The convention-review prompt (docs/workflows/ot-loop-job.md § 13). Pure; names no
 * slash command or MCP, so every driver can run it.
 * @public
 */
export const buildReviewPrompt = (input: BuildReviewPromptInput): string => {
  const { mergeBase, skillPath } = input;
  const procedure = `Read ${skillPath} and follow its Procedure on the committed diff \`git diff ${mergeBase}...HEAD\`
(the change under review). Run its machine checks one at a time. Skip its "In OpenThrottle"
follow-up filing and outcome reporting: the caller does both.`;

  return `${[REVIEW_PROMPT_INTRO, procedure, REVIEW_PROMPT_RESULT_INSTRUCTIONS].join('\n\n')}\n`;
};
