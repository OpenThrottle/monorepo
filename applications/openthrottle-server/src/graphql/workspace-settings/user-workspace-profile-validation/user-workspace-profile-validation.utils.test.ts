import { describe, expect, test } from 'vitest';

import { WORKSPACE_EDITOR_ID } from '../workspace-editor-id.enum.ts';
import {
  validateContactDisplayName,
  validateContactEmail,
  validateEnabledEditors,
} from './user-workspace-profile-validation.utils.ts';

describe('validateContactDisplayName', () => {
  test('returns trimmed name when valid', () => {
    expect(validateContactDisplayName('  Matt  ')).toBe('Matt');
  });

  test('returns null when blank', () => {
    expect(validateContactDisplayName('   ')).toBeNull();
    expect(validateContactDisplayName(null)).toBeNull();
  });

  test('throws when name exceeds max length', () => {
    expect(() => validateContactDisplayName('a'.repeat(257))).toThrow(
      /contactDisplayName must be at most 256/,
    );
  });
});

describe('validateContactEmail', () => {
  test('returns trimmed email when valid', () => {
    expect(validateContactEmail('  dev@example.com  ')).toBe('dev@example.com');
  });

  test('returns null when blank', () => {
    expect(validateContactEmail('')).toBeNull();
    expect(validateContactEmail(null)).toBeNull();
  });

  test.each(['a@b.c', 'a@b.c.d', 'a.b@c..d', 'a@.b.c'])('accepts %j', (v) => {
    expect(validateContactEmail(v)).toBe(v);
  });

  test.each([
    'a@b',
    'a@.b',
    'a@b.',
    'a@.',
    'a@..',
    '@b.c',
    'a@@b.c',
    'a@b@c.d',
    'a b@c.d',
    'a@b c.d',
  ])('rejects %j', (v) => {
    expect(() => validateContactEmail(v)).toThrow(/valid email address/);
  });

  test('throws for invalid email format', () => {
    expect(() => validateContactEmail('not-an-email')).toThrow(
      /valid email address/,
    );
  });

  test('throws when email exceeds max length', () => {
    const local = `${'a'.repeat(310)}@example.com`;
    expect(() => validateContactEmail(local)).toThrow(
      /contactEmail must be at most 320/,
    );
  });
});

describe('validateEnabledEditors', () => {
  test('returns undefined when omitted', () => {
    expect(validateEnabledEditors(undefined)).toBeUndefined();
    expect(validateEnabledEditors(null)).toBeUndefined();
  });

  test('deduplicates while preserving order', () => {
    expect(
      validateEnabledEditors([
        WORKSPACE_EDITOR_ID.VSCODE,
        WORKSPACE_EDITOR_ID.CURSOR,
        WORKSPACE_EDITOR_ID.VSCODE,
      ]),
    ).toEqual(['vscode', 'cursor']);
  });

  test('returns empty array when clearing editors', () => {
    expect(validateEnabledEditors([])).toEqual([]);
  });

  test('throws for unknown editor ids', () => {
    expect(() =>
      // @ts-expect-error - deliberately invalid editor id to exercise the runtime guard
      validateEnabledEditors(['unknown']),
    ).toThrow(/unknown editor id/);
  });
});
