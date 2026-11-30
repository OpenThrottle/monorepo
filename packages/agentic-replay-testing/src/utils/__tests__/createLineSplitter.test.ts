import { describe, expect, it } from 'vitest';

import { createLineSplitter } from '../createLineSplitter.ts';

/**
 * @description Feed `chunks` through a splitter and return every line it
 * emitted, flushing at the end when `flush` is set.
 */
function split(chunks: readonly Buffer[], flush: boolean): string[] {
  const lines: string[] = [];
  const splitter = createLineSplitter((line) => lines.push(line));
  chunks.forEach((chunk) => splitter.push(chunk));
  if (flush) {
    splitter.flush();
  }
  return lines;
}

describe('createLineSplitter', () => {
  describe('push', () => {
    it('emits each newline-terminated line in order', () => {
      expect(split([Buffer.from('one\ntwo\n')], false)).toEqual(['one', 'two']);
    });

    it('holds an unterminated line until its newline arrives', () => {
      const chunks = [Buffer.from('{"a":'), Buffer.from('1}\n')];

      expect(split(chunks, false)).toEqual(['{"a":1}']);
    });

    it('decodes a multibyte character split across two chunks', () => {
      const bytes = Buffer.from('café\n');
      const cut = bytes.length - 2;
      const chunks = [bytes.subarray(0, cut), bytes.subarray(cut)];

      expect(split(chunks, false)).toEqual(['café']);
    });

    it('drops blank and whitespace-only lines', () => {
      expect(split([Buffer.from('a\n\n  \nb\n')], false)).toEqual(['a', 'b']);
    });
  });

  describe('flush', () => {
    it('emits the unterminated trailing text', () => {
      expect(split([Buffer.from('a\ntail')], true)).toEqual(['a', 'tail']);
    });

    it('emits nothing when no text is pending', () => {
      expect(split([Buffer.from('a\n')], true)).toEqual(['a']);
    });
  });
});
