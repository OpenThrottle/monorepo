import { describe, expect, it } from 'vitest';

import { getWeightedTweetLength } from '../getWeightedTweetLength.ts';

// Pathological input for CodeQL js/polynomial-redos: the old regex takes about a
// minute on a run this long, well past the suite's test timeout.
const ATTACK_LENGTH = 200_000;

describe('getWeightedTweetLength', () => {
  it('counts plain ASCII one per character', () => {
    expect(getWeightedTweetLength('hello world')).toBe(11);
  });

  it('counts a URL as 23 whatever its length', () => {
    const url = `https://github.com/openthrottle/monorepo/pull/978/files`;

    expect(getWeightedTweetLength(`see ${url}`)).toBe(4 + 23);
    expect(getWeightedTweetLength('https://x.co')).toBe(23);
  });

  it('counts a bare domain as a URL', () => {
    expect(getWeightedTweetLength('openthrottle.ai')).toBe(23);
  });

  it('leaves trailing punctuation outside the URL', () => {
    expect(getWeightedTweetLength('(https://openthrottle.ai).')).toBe(
      1 + 23 + 2,
    );
  });

  it('counts an emoji as 2', () => {
    expect(getWeightedTweetLength('🚀')).toBe(2);
  });

  it('counts a ZWJ sequence or skin-toned emoji as one emoji', () => {
    expect(getWeightedTweetLength('👩‍💻')).toBe(2);
    expect(getWeightedTweetLength('👍🏽')).toBe(2);
    expect(getWeightedTweetLength('🇺🇸')).toBe(2);
  });

  it('counts CJK as 2 per character', () => {
    expect(getWeightedTweetLength('日本')).toBe(4);
  });

  it('counts curly quotes and dashes as 1', () => {
    expect(getWeightedTweetLength('“a—b”')).toBe(5);
  });
});

describe('getWeightedTweetLength trailing URL punctuation', () => {
  it('weighs a run of mixed trailing punctuation as plain text', () => {
    expect(getWeightedTweetLength(`openthrottle.ai/docs?!".`)).toBe(23 + 4);
  });

  it('keeps punctuation that is not trailing inside the URL', () => {
    expect(getWeightedTweetLength('https://x.co/a!b')).toBe(23);
  });

  it('stays linear on a long run of ! before a non-punctuation suffix', () => {
    expect(
      getWeightedTweetLength(`https://x.co/${'!'.repeat(ATTACK_LENGTH)}a`),
    ).toBe(23);
  });
});
