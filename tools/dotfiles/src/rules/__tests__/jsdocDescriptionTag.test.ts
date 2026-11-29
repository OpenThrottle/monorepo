import { RuleTester } from '@typescript-eslint/rule-tester';
import { afterAll, describe, it } from 'vitest';

import { jsdocDescriptionTag } from '../jsdocDescriptionTag.ts';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester();

ruleTester.run('jsdoc-description-tag', jsdocDescriptionTag, {
  invalid: [
    {
      // Single-line block.
      code: `/** Joins two paths. */
export const join = (a: string, b: string): string => {
  return a + b;
};
`,
      errors: [{ line: 1, messageId: 'missingDescriptionTag' }],
      output: `/** @description Joins two paths. */
export const join = (a: string, b: string): string => {
  return a + b;
};
`,
    },
    {
      // Multi-line block: the tag goes on the first prose line, which keeps its indent.
      code: `/**
 * Joins two paths.
 *
 * Second paragraph.
 * @public
 */
export function join(a: string, b: string): string {
  return a + b;
}
`,
      errors: [{ line: 1, messageId: 'missingDescriptionTag' }],
      output: `/**
 * @description Joins two paths.
 *
 * Second paragraph.
 * @public
 */
export function join(a: string, b: string): string {
  return a + b;
}
`,
    },
    {
      // Prose on the opener line of a multi-line block.
      code: `/** Joins two paths,
 * then normalizes. */
const join = 1;
`,
      errors: [{ messageId: 'missingDescriptionTag' }],
      output: `/** @description Joins two paths,
 * then normalizes. */
const join = 1;
`,
    },
    {
      // Non-exported declarations, types and `export default` all count.
      code: `import a from 'a';

/** A type. */
type T = string;

/** An interface. */
export interface I {
  readonly t: T;
}

/** The default. */
export default a;
`,
      errors: [
        { line: 3, messageId: 'missingDescriptionTag' },
        { line: 6, messageId: 'missingDescriptionTag' },
        { line: 11, messageId: 'missingDescriptionTag' },
      ],
      output: `import a from 'a';

/** @description A type. */
type T = string;

/** @description An interface. */
export interface I {
  readonly t: T;
}

/** @description The default. */
export default a;
`,
    },
    {
      // A line comment between the block and the statement does not detach it.
      code: `/** Logs. */
// Logs once.
console.log(1);
`,
      errors: [{ messageId: 'missingDescriptionTag' }],
      output: `/** @description Logs. */
// Logs once.
console.log(1);
`,
    },
    {
      // Inline `{@link}` is prose, not a block tag.
      code: `/** See {@link other}. */
export const x = 1;
`,
      errors: [{ messageId: 'missingDescriptionTag' }],
      output: `/** @description See {@link other}. */
export const x = 1;
`,
    },
    {
      // The file's first block is documentation when no blank line separates it.
      code: `/** The answer. */
export const answer = 42;
`,
      errors: [{ messageId: 'missingDescriptionTag' }],
      output: `/** @description The answer. */
export const answer = 42;
`,
    },
  ],
  valid: [
    // Already tagged, single- and multi-line.
    `/** @description Joins. */
export const a = 1;
`,
    `/**
 * @description Joins two paths.
 * @public
 */
export const a = 1;
`,
    // @description after another tag still counts.
    `/**
 * @public
 * @description Joins.
 */
export const a = 1;
`,
    // Tags only: nothing to tag.
    `/** @public */
export const a = 1;
`,
    `/**
 * @deprecated Use b.
 */
export const a = 1;
`,
    // Line and plain block comments are not JSDoc.
    `// Joins two paths.
export const a = 1;
`,
    `/* Joins two paths. */
export const a = 1;
`,
    // A banner is not JSDoc.
    `/*** Section ***/
export const a = 1;
`,
    // Members are out of scope.
    `export interface I {
  /** The id. */
  readonly id: string;
}
`,
    `export class C {
  /** Runs. */
  run(): void {}
}
`,
    // A file header above the imports is out of scope.
    `/**
 * What this file does.
 */

import a from 'a';

export const b = a;
`,
    // A file header set off by a blank line before the first statement is out of scope.
    `/**
 * What this file does.
 */

export const a = 1;
`,
    // A header followed by a tagged declaration block: only the attached block is checked.
    `/**
 * What this file does.
 */

/** @description The answer. */
export const answer = 42;
`,
    // A header between the imports and the first declaration, set off by a blank line.
    `import a from 'a';

/**
 * What this file does.
 */

type T = typeof a;
`,
    // Empty JSDoc.
    `/** */
export const a = 1;
`,
  ],
});
