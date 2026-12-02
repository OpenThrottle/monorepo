import { UI_LINE_PREFIX } from '../data/ui-verification.ts';

/**
 * @description A task's `ui:` acceptance lines (docs/workflows/ot-loop-job.md § 14), the only thing
 * that opts a task into browser verification. Entries are trimmed and returned verbatim, prefix
 * kept, so the prompt can list them exactly as written; the prefix match ignores case.
 * @public
 */
export const getUiRequirements = (
  requirements: readonly string[],
): readonly string[] => {
  return requirements
    .map((entry) => entry.trim())
    .filter((entry) => entry.toLowerCase().startsWith(UI_LINE_PREFIX));
};
