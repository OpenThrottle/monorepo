import { describe, expect, test } from 'vitest';

import { scanTake } from '../scanTake.ts';

describe('scanTake', () => {
  describe('with clean text', () => {
    test('passes', () => {
      const scan = scanTake([
        { name: 'home', text: 'Welcome ada@atlasworks.example' },
      ]);

      expect(scan).toEqual({ errors: [], ok: true, warnings: [] });
    });
  });

  describe('with a leak', () => {
    test('fails on a home directory and names the source', () => {
      const scan = scanTake([{ name: 'plans', text: 'cd /Users/alex/code' }]);

      expect(scan.ok).toBe(false);
      expect(scan.errors[0]).toMatchObject({
        rule: 'home-path',
        source: 'plans',
      });
    });

    test('fails on a private denylisted name', () => {
      expect(scanTake([{ name: 'a', text: 'Shiftsmart repo' }]).ok).toBe(false);
    });

    test('reports the same finding across sources once', () => {
      const text = 'token ghp_abcdefghijklmnopqrstuvwxyz0123';
      const scan = scanTake([
        { name: 'a', text },
        { name: 'b', text },
      ]);

      expect(scan.errors).toHaveLength(1);
    });
  });

  describe('with only a warning', () => {
    test('stays ok and reports it', () => {
      const scan = scanTake([
        { name: 'a', text: 'see https://private.example/x?token=1' },
      ]);

      expect(scan.ok).toBe(true);
      expect(scan.warnings.map((finding) => finding.rule)).toContain(
        'external-url',
      );
    });
  });
});
