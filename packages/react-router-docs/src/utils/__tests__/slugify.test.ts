import { describe, expect, test } from 'vitest';

import { slugify } from '../slugify';

// Pathological input for CodeQL js/polynomial-redos: the old regex takes about a
// minute on a run this long, well past the suite's test timeout.
const ATTACK_LENGTH = 200_000;

describe('slugify', () => {
  test('lowercases and hyphenates whitespace', () => {
    expect(slugify('Getting Started')).toBe('getting-started');
  });

  test('collapses punctuation runs and trims edges', () => {
    expect(slugify('  What is OpenThrottle?  ')).toBe('what-is-openthrottle');
    expect(slugify('Run `pnpm` now')).toBe('run-pnpm-now');
  });

  test('strips leading/trailing emphasis so it matches rendered text', () => {
    expect(slugify('**Bold heading**')).toBe('bold-heading');
  });
});

describe('slugify edges', () => {
  test('trims hyphens produced at either end', () => {
    expect(slugify('--a--b--')).toBe('a-b');
    expect(slugify('!!!')).toBe('');
  });

  test('stays linear on a long non-alphanumeric run', () => {
    expect(slugify(`a${'-'.repeat(ATTACK_LENGTH)}b`)).toBe('a-b');
  });
});
