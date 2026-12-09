/**
 * @description The prompt of one check run: a fixed frame the check author cannot remove, the
 * check body, and the check's diff slice wrapped as untrusted data.
 */
import { randomBytes } from 'node:crypto';

import { fillTemplate } from '@openthrottle/nodejs-utils';

import { PROMPT_COPY } from '../data/copy.ts';
import type { CheckDefinition } from '../types/check.ts';
import type { DiffFile } from '../types/diff.ts';
import { renderDiffForPrompt } from './diff.ts';

const WORD_JOINER = '⁠';

/** @description Same token set the webhook renderer breaks (docs/openthrottle/webhook-triggered-agent-jobs.md § Prompt templating). */
const DEFANG_PATTERN = /[$@]|(?<=^|\s)\/(?=\p{L})|<(?=[\p{L}/])/gmu;

/**
 * @description Breaks every token an agent harness could act on (`$`, `@`, a leading slash command,
 * and `<` before a letter or `/`) with U+2060, so the diff cannot forge the closing tag or call a
 * harness feature.
 * @public
 */
export const defangUntrusted = (text: string): string => {
  return text.replace(DEFANG_PATTERN, (match) => `${match}${WORD_JOINER}`);
};

/**
 * @description Builds the prompt. `nonce` is injectable for tests; production uses 16 random bytes.
 * @public
 */
export const buildCheckPrompt = (input: {
  readonly check: CheckDefinition;
  readonly files: readonly DiffFile[];
  readonly nonce?: string;
}): string => {
  const { check } = input;
  const nonce = input.nonce ?? randomBytes(16).toString('hex');
  const tag = `pr-diff-${nonce}`;
  const diff = defangUntrusted(renderDiffForPrompt(input.files));

  return [
    PROMPT_COPY.intro,
    fillTemplate(PROMPT_COPY.untrusted, { nonce }),
    fillTemplate(PROMPT_COPY.checkHeading, { name: check.name }),
    check.description,
    PROMPT_COPY.instructionHeading,
    check.body,
    fillTemplate(PROMPT_COPY.rules, {
      maxFindings: String(check.maxFindings),
    }),
    PROMPT_COPY.diffHeading,
    `<${tag}>\n${diff}\n</${tag}>`,
    PROMPT_COPY.verdict,
  ].join('\n\n');
};
