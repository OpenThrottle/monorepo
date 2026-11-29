import { describe, expect, it } from 'vitest';

import { readGatedPrefixes } from '../readGatedPrefixes.ts';

describe('readGatedPrefixes', () => {
  it('reads a plain array of quoted prefixes', () => {
    const source = `const GATED_PREFIXES = [\n  '/blog',\n  '/pull-requests',\n];`;

    expect(readGatedPrefixes(source)).toEqual({
      ok: true,
      value: ['/blog', '/pull-requests'],
    });
  });

  it('fails when the declaration is missing', () => {
    expect(readGatedPrefixes('const OTHER = [];').ok).toBe(false);
  });

  it('fails on an array it cannot read in full', () => {
    const result = readGatedPrefixes(
      `const GATED_PREFIXES = ['/blog', ...MORE];`,
    );

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain('not a plain array');
  });

  it('fails on an empty array', () => {
    expect(readGatedPrefixes('const GATED_PREFIXES = [];').ok).toBe(false);
  });
});
