import { slugify } from './slugify';

/** @description A single on-page heading (h2/h3) derived from a doc's Markdown source. */
export interface DocHeading {
  /** Heading level: 2 (section) or 3 (subsection). */
  readonly depth: 2 | 3;
  /** Anchor id — matches the rendered heading's `id` (see {@link slugify}). */
  readonly id: string;
  /** Plain-text heading label (inline Markdown stripped). */
  readonly text: string;
}

/**
 * @description `#`/`##`/`###`, whitespace, then the label up to the first line
 * terminator. Deliberately has no trailing `\s*$`: `(.*\S)\s*$` is quadratic on a
 * long whitespace run (CodeQL js/polynomial-redos), so {@link extractDocHeadings}
 * trims the label and checks the remainder is blank in code instead.
 */
const HEADING_RE = /^(#{2,3})\s+(\S.*)/u;
const FENCE_RE = /^(?:```|~~~)/u;

/** @description Strip the inline Markdown that MDX would render away, leaving plain text. */
const stripInlineMarkdown = (value: string): string => {
  return value
    .replace(/`([^`]*)`/gu, '$1')
    .replace(/\[([^[\]]+)\]\([^)]*\)/gu, '$1')
    .replace(/[*_~]/gu, '')
    .trim();
};

/**
 * @description Extract the h2/h3 heading outline from a Markdown source string, in document
 * order, skipping fenced code blocks (so a `## comment` inside a code sample is
 * never mistaken for a heading). Ids are derived with the shared
 * {@link slugify}, so they match the ids the render layer assigns to the same
 * headings. h1 is intentionally excluded — it is the page title, not part of the
 * on-page outline.
 *
 * @public
 */
export const extractDocHeadings = (content: string): readonly DocHeading[] => {
  const headings: DocHeading[] = [];
  let inFence = false;

  for (const rawLine of content.split('\n')) {
    if (FENCE_RE.test(rawLine.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }

    const match = HEADING_RE.exec(rawLine);
    if (match === null) {
      continue;
    }
    // `.` stops at a line terminator; anything after it must be whitespace.
    const isRestBlank = rawLine.slice(match[0].length).trim() === '';
    if (!isRestBlank) {
      continue;
    }

    const text = stripInlineMarkdown((match[2] ?? '').trimEnd());
    if (text.length === 0) {
      continue;
    }

    headings.push({
      depth: match[1]?.length === 2 ? 2 : 3,
      id: slugify(text),
      text,
    });
  }

  return headings;
};
