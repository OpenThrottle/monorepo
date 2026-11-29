import type { Result } from '@openthrottle/openthrottle-social';

const ARRAY_PATTERN = /const GATED_PREFIXES = \[([^\]]*)\];/;
const ITEM_PATTERN = /'(\/[a-z0-9-]+)'/g;

/**
 * @description Read `GATED_PREFIXES` out of the auth middleware's source text. The constant is
 * not exported and showroom has no business depending on the auth package, so this reads the
 * text and fails loudly, rather than guessing, when the declaration is not a plain array of
 * quoted route prefixes.
 */
export const readGatedPrefixes = (
  source: string,
): Result<ReadonlyArray<string>, string> => {
  const body = ARRAY_PATTERN.exec(source)?.[1];

  if (body === undefined) {
    return {
      error: `no "const GATED_PREFIXES = [...];" declaration found in the auth middleware`,
      ok: false,
    };
  }

  const prefixes = [...body.matchAll(ITEM_PATTERN)].flatMap((match) => {
    return match[1] === undefined ? [] : [match[1]];
  });
  const leftover = body.replace(ITEM_PATTERN, '').replace(/[\s,]/g, '');

  if (prefixes.length === 0 || leftover !== '') {
    return {
      error: `GATED_PREFIXES is not a plain array of quoted route prefixes (unparsed: "${leftover}")`,
      ok: false,
    };
  }

  return { ok: true, value: prefixes };
};
