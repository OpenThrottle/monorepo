import type { TSESTree } from '@typescript-eslint/utils';
import { ESLintUtils } from '@typescript-eslint/utils';

/**
 * The jsdoc-description-tag rule: JSDoc prose on a top-level declaration sits
 * behind an inline `@description` tag.
 *
 * Code style puts a block's prose behind `@description` so every JSDoc reads
 * the same way and tooling can find the description without guessing where it
 * ends. The rule looks only at the JSDoc block attached to a Program-level
 * statement (an `export` wrapper counts as the statement) with no blank line
 * between them. Members and file headers are out of scope. A block whose text
 * before its first block tag is empty (`/** @public *\/`) has nothing to tag
 * and is valid. The fix inserts `@description ` in front of the first prose
 * line.
 */

type MessageIds = 'missingDescriptionTag';

interface ProseStart {
  /** @description Offset of the first prose character, within the comment value. */
  readonly offset: number;
}

const createRule = ESLintUtils.RuleCreator(
  () =>
    'https://github.com/OpenThrottle/monorepo/blob/main/docs/monorepo/code-style.md#jsdoc-comments',
);

/**
 * @description Whether a comment is a JSDoc block: `/** … *\/`, and not a
 * `/*** … *\/` banner.
 */
const isJsdoc = (
  comment: TSESTree.Comment,
): comment is TSESTree.BlockComment => {
  return (
    comment.type === 'Block' &&
    comment.value.startsWith('*') &&
    !comment.value.startsWith('**')
  );
};

/**
 * @description Where the block's untagged prose begins, or `undefined` when
 * it has none: the text before its first block tag is empty, or the block
 * already carries `@description`. A block tag is an `@word` that opens a line;
 * an inline `{@link …}` is prose.
 */
const findProseStart = (value: string): ProseStart | undefined => {
  if (/(^|\s)@description\b/.test(value)) return undefined;

  // Drop the second `*` of the `/**` opener.
  let lineStart = 1;
  for (const line of value.slice(1).split('\n')) {
    const lead = /^\s*(?:\*(?!\/)\s*)?/.exec(line)?.[0] ?? '';
    const rest = line.slice(lead.length).trimEnd();
    if (rest.startsWith('@')) return undefined;
    if (rest.length > 0) return { offset: lineStart + lead.length };

    lineStart += line.length + 1;
  }

  return undefined;
};

export const jsdocDescriptionTag = createRule<[], MessageIds>({
  create(context) {
    const { sourceCode } = context;

    /**
     * @description The JSDoc block attached to a statement: the last JSDoc
     * among the comments before it, with no blank line between it and the
     * next token or comment. A block set off by a blank line (a file header,
     * a section banner) documents nothing.
     */
    const findAttachedJsdoc = (
      statement: TSESTree.ProgramStatement,
    ): TSESTree.BlockComment | undefined => {
      const comment = sourceCode.getCommentsBefore(statement).findLast(isJsdoc);
      if (comment === undefined) return undefined;

      const after = sourceCode.getTokenAfter(comment, {
        includeComments: true,
      });
      if (after === null) return undefined;

      const isSetOff = after.loc.start.line - comment.loc.end.line > 1;
      return isSetOff ? undefined : comment;
    };

    return {
      Program(program): void {
        for (const statement of program.body) {
          if (statement.type === 'ImportDeclaration') continue;

          const comment = findAttachedJsdoc(statement);
          if (comment === undefined) continue;

          const prose = findProseStart(comment.value);
          if (prose === undefined) continue;

          // `range[0]` is the `/`; the value starts after `/*`.
          const insertAt = comment.range[0] + 2 + prose.offset;
          context.report({
            fix: (fixer) => {
              return fixer.insertTextAfterRange(
                [insertAt, insertAt],
                '@description ',
              );
            },
            loc: comment.loc,
            messageId: 'missingDescriptionTag',
          });
        }
      },
    };
  },
  defaultOptions: [],
  meta: {
    docs: {
      description: `Put JSDoc prose on a top-level declaration behind an inline \`@description\` tag.`,
    },
    fixable: 'code',
    messages: {
      missingDescriptionTag: `JSDoc prose goes behind an inline \`@description\` tag. Prefix the first line with \`@description \` (\`eslint --fix\` does).`,
    },
    schema: [],
    type: 'suggestion',
  },
  name: 'jsdoc-description-tag',
});
