import { describe, expect, it } from 'vitest';

import type { Scrubber } from '../claude-doctor.ts';
import { scrubText } from '../claude-doctor.ts';

const scrubber: Scrubber = { homeDirs: [], hostname: null, token: null };

describe('scrubText emails', () => {
  it.each([
    ['plain', 'mail me at someone@example.com now', 'mail me at <email> now'],
    ['sub-domains', 'a.b+c_d%e@mail.eu.example.org', '<email>'],
    ['two on a line', 'a@x.io, b@y.io', '<email>, <email>'],
    ['across lines', 'a@x.io\nb@y.io\n', '<email>\n<email>\n'],
    ['in parentheses', '(dev@example.com)', '(<email>)'],
    ['in a url', 'https://u:p@host.test/x', 'https://u:<email>/x'],
    ['uppercase', 'Dev@Example.COM', '<email>'],
    ['hyphenated domain', 'a@my-host.example.com', '<email>'],
    [
      'the second address starts where the first one ends',
      'a@b.c+d@e.f',
      '<email><email>',
    ],
    ['a leading dot or plus belongs to the local part', '+.a@b.co', '<email>'],
  ])('replaces %s', (_label, input, expected) => {
    expect(scrubText(input, scrubber)).toBe(expected);
  });

  it.each([
    'no at sign here',
    'a@b',
    'a@.com',
    '@example.com',
    ' @example.com',
    'user@localhost',
  ])('leaves %j alone', (input) => {
    expect(scrubText(input, scrubber)).toBe(input);
  });
});
