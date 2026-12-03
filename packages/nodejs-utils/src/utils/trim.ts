/**
 * @description Linear-time replacements for the `/x+$/`, `/^x+/` and `/^x+|x+$/`
 * regexes that CodeQL reports as `js/polynomial-redos`: `String.prototype.replace`
 * retries such a pattern from every start index, so a long run of `x` followed by
 * anything else costs quadratic time. These scan from the end once instead.
 */

/**
 * @description Removes every trailing character found in `chars`, like
 * `value.replace(/[chars]+$/, '')` but linear in the input. `chars` is a set of
 * single UTF-16 code units, not a substring.
 * @public
 */
export const trimEndChars = (value: string, chars: string): string => {
  let end = value.length;
  while (end > 0 && chars.includes(value.charAt(end - 1))) {
    end -= 1;
  }
  return value.slice(0, end);
};

/**
 * @description Removes every leading character found in `chars`, like
 * `value.replace(/^[chars]+/, '')` but linear in the input.
 * @public
 */
export const trimStartChars = (value: string, chars: string): string => {
  let start = 0;
  while (start < value.length && chars.includes(value.charAt(start))) {
    start += 1;
  }
  return value.slice(start);
};

/**
 * @description Removes every leading and trailing character found in `chars`,
 * like `value.replace(/^[chars]+|[chars]+$/g, '')` but linear in the input.
 * @public
 */
export const trimChars = (value: string, chars: string): string => {
  return trimEndChars(trimStartChars(value, chars), chars);
};
