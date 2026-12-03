import { describe, expect, test } from 'vitest';

import { trimChars, trimEndChars, trimStartChars } from '../trim.ts';

// The quadratic regex these replace takes ~1 minute on this input, far past
// the suite's test timeout; the linear scan finishes in milliseconds.
const ATTACK_LENGTH = 200_000;

describe('trimEndChars', () => {
  test('strips a trailing run of any listed character', () => {
    expect(trimEndChars('a/b///', '/')).toBe('a/b');
    expect(trimEndChars('src/app.ts.)!', '.,;:!?)')).toBe('src/app.ts');
  });

  test('leaves the value alone when nothing trails', () => {
    expect(trimEndChars('a/b', '/')).toBe('a/b');
    expect(trimEndChars('', '/')).toBe('');
  });

  test('empties a value made only of listed characters', () => {
    expect(trimEndChars('////', '/')).toBe('');
  });

  test('is linear on a long run followed by a non-matching suffix', () => {
    const attack = `x${'/'.repeat(ATTACK_LENGTH)}x`;
    expect(trimEndChars(attack, '/')).toBe(attack);
  });
});

describe('trimStartChars', () => {
  test('strips a leading run of any listed character', () => {
    expect(trimStartChars('//a/b', '/')).toBe('a/b');
    expect(trimStartChars('-_x', '-_')).toBe('x');
  });

  test('leaves the value alone when nothing leads', () => {
    expect(trimStartChars('a//', '/')).toBe('a//');
  });
});

describe('trimChars', () => {
  test('strips both ends and keeps inner characters', () => {
    expect(trimChars('--a-b--', '-')).toBe('a-b');
  });

  test('is linear on a long run followed by a non-matching suffix', () => {
    const attack = `${'-'.repeat(ATTACK_LENGTH)}x${'-'.repeat(ATTACK_LENGTH)}y`;
    expect(trimChars(attack, '-')).toBe(`x${'-'.repeat(ATTACK_LENGTH)}y`);
  });
});
