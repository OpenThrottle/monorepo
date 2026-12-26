/**
 * @description Reads the agent verdict: the last `ot-verdict` fenced block of the agent's answer.
 */
import { toErrorMessage } from '@openthrottle/nodejs-utils';
import { z } from 'zod';

import { CHECK_LIMITS, VERDICT_FENCE } from '../data/limits.ts';
import type { AgentVerdict } from '../types/verdict.ts';

const findingSchema = z
  .object({
    endLine: z.number().int().positive().nullable(),
    line: z.number().int().positive(),
    message: z.string().trim().min(1).max(CHECK_LIMITS.findingMessageMaxLength),
    path: z.string().trim().min(1),
    severity: z.enum(['error', 'warning']),
    suggestion: z.string().nullable(),
  })
  .refine((finding) => {
    return finding.endLine === null || finding.endLine >= finding.line;
  }, 'endLine must not be before line');

const summarySchema = z
  .string()
  .trim()
  .min(1)
  .max(CHECK_LIMITS.summaryMaxLength);

const verdictSchema = z.discriminatedUnion('status', [
  z.object({
    findings: z.tuple([]),
    status: z.literal('pass'),
    summary: summarySchema,
  }),
  z.object({
    findings: z.array(findingSchema).min(1),
    status: z.literal('fail'),
    summary: summarySchema,
  }),
]);

/** @public */
export type ParseAgentVerdictResult =
  | { readonly detail: string; readonly kind: 'invalid-verdict' }
  | { readonly kind: 'no-verdict' }
  | { readonly kind: 'ok'; readonly verdict: AgentVerdict };

/**
 * @description The body of the last ` ```ot-verdict ` block, or `undefined` when there is none (an
 * unclosed block counts as none). A JSON string cannot hold a bare newline, so a line that is only
 * a fence always closes the block.
 * @public
 */
export const extractLastVerdictBlock = (output: string): string | undefined => {
  let last: string | undefined;
  let open: string[] | undefined;

  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (open === undefined) {
      if (trimmed === `\`\`\`${VERDICT_FENCE}`) {
        open = [];
      }
      continue;
    }

    if (trimmed === '```') {
      last = open.join('\n');
      open = undefined;
      continue;
    }

    open.push(line);
  }

  return last;
};

/**
 * @description Parses the agent's final answer. No retry on a bad block: a silent retry hides
 * prompt rot, so a missing or malformed verdict is an error result.
 * @public
 */
export const parseAgentVerdict = (output: string): ParseAgentVerdictResult => {
  const block = extractLastVerdictBlock(output);

  if (block === undefined) {
    return { kind: 'no-verdict' };
  }

  let json: unknown;

  try {
    json = JSON.parse(block);
  } catch (error) {
    return {
      detail: `not JSON: ${toErrorMessage(error)}`,
      kind: 'invalid-verdict',
    };
  }

  const parsed = verdictSchema.safeParse(json);

  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');

    return { detail, kind: 'invalid-verdict' };
  }

  return { kind: 'ok', verdict: parsed.data };
};
