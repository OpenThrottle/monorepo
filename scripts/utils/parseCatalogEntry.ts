/**
 * @description One `name: version` scalar from a pnpm catalog block.
 */
export interface CatalogEntry {
  readonly dependency: string;
  readonly version: string;
}

const isQuote = (char: string): boolean => {
  return char === `'` || char === `"`;
};

/**
 * @description Splits an indented `  'name': 'version'` line (quotes optional) into its key and
 * value. A hand-written scan standing in for the former
 * `/^\s+(['"]?)(.+?)\1\s*:\s*(['"]?)(.+?)\3\s*$/`, whose lazy quantifiers backtracked
 * quadratically; same result for every real catalog line. An inline comment stays in the version.
 * Returns undefined for a line that is not an indented `key: value` pair.
 */
export const parseCatalogEntry = (line: string): CatalogEntry | undefined => {
  const trimmed = line.trimStart();

  if (trimmed.length === line.length || trimmed === '') {
    return undefined;
  }

  const quote = trimmed.charAt(0);
  let dependency: string | undefined;
  let afterKey = 0;

  if (isQuote(quote)) {
    // Quoted key: ends at the first matching quote that is followed by `\s*:`.
    let close = trimmed.indexOf(quote, 1);

    while (close !== -1 && dependency === undefined) {
      const rest = trimmed.slice(close + 1).trimStart();

      if (close > 1 && rest.startsWith(':')) {
        dependency = trimmed.slice(1, close);
        afterKey = trimmed.length - rest.length + 1;
      }

      close = trimmed.indexOf(quote, close + 1);
    }
  }

  if (dependency === undefined) {
    // Unquoted key: everything before the first colon (not the first character).
    const colon = trimmed.indexOf(':', 1);

    if (colon === -1) {
      return undefined;
    }

    dependency = trimmed.slice(0, colon).trimEnd();
    afterKey = colon + 1;
  }

  const rest = trimmed.slice(afterKey).trim();

  if (rest === '') {
    return undefined;
  }

  const valueQuote = rest.charAt(0);
  const isQuoted =
    isQuote(valueQuote) && rest.length >= 3 && rest.endsWith(valueQuote);
  const version = isQuoted ? rest.slice(1, -1) : rest;

  return { dependency, version };
};
