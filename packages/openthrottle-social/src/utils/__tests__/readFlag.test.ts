import { describe, expect, it } from 'vitest';

import { readFlag } from '../readFlag.ts';

describe('readFlag', () => {
  describe('when the flag is absent', () => {
    it('returns undefined', () => {
      expect(readFlag(['--other', 'x'], '--name')).toBeUndefined();
    });
  });

  describe('when the flag is written --name=value', () => {
    it('returns the inline value', () => {
      expect(readFlag(['--name=abc=def'], '--name')).toBe('abc=def');
    });

    it('returns an empty string for --name=', () => {
      expect(readFlag(['--name='], '--name')).toBe('');
    });
  });

  describe('when the flag is written --name value', () => {
    it('returns the next argument', () => {
      expect(readFlag(['--name', 'abc'], '--name')).toBe('abc');
    });
  });

  describe('when the flag is last with no value', () => {
    it('returns undefined', () => {
      expect(readFlag(['--name'], '--name')).toBeUndefined();
    });
  });
});
