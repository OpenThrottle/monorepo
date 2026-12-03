import { describe, expect, it } from 'vitest';

import { expectedName } from '../primitive-shape-shared.ts';

describe('expectedName', () => {
  it('uses the basename without its extension', () => {
    expect(expectedName('src/components/Button.tsx')).toBe('Button');
  });

  it('uses the parent directory for an index file', () => {
    expect(expectedName('src/hooks/useFoo/index.ts')).toBe('useFoo');
  });

  it('camelCases a kebab-case name when asked', () => {
    expect(expectedName('hooks/use-foo-bar.ts', { camelCase: true })).toBe('useFooBar'); // prettier-ignore
    expect(expectedName('hooks/use--foo---bar.ts', { camelCase: true })).toBe('useFooBar'); // prettier-ignore
    expect(expectedName('hooks/use-foo-.ts', { camelCase: true })).toBe('useFoo-'); // prettier-ignore
    expect(expectedName('hooks/useFoo.ts', { camelCase: true })).toBe('useFoo');
  });

  it('leaves a kebab-case name alone by default', () => {
    expect(expectedName('hooks/use-foo-bar.ts')).toBe('use-foo-bar');
  });
});
