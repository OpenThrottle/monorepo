import { describe, expect, it } from 'vitest';

import type { CheckDefinition } from '../../types/check.ts';
import type { AgentFinding } from '../../types/verdict.ts';
import { deriveCheckResult, fingerprintFinding } from '../check-result.ts';
import { parseUnifiedDiff } from '../diff.ts';

const CHECK: CheckDefinition = {
  body: 'Flag it.',
  description: 'Props are readonly.',
  ignore: [],
  maxFindings: 10,
  mode: 'advisory',
  model: undefined,
  name: 'Readonly',
  paths: ['**/*'],
  slug: 'readonly',
  sourcePath: '.agents/checks/readonly.md',
  warnings: [],
};

const FILES = parseUnifiedDiff(
  [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -1,2 +1,3 @@',
    ' interface A {',
    '+  id: string;',
    ' }',
  ].join('\n'),
);

const finding = (overrides: Partial<AgentFinding>): AgentFinding => {
  return {
    endLine: null,
    line: 2,
    message: 'Not readonly.',
    path: 'a.ts',
    severity: 'error',
    suggestion: '  readonly id: string;',
    ...overrides,
  };
};

const derive = (findings: readonly AgentFinding[], check = CHECK) => {
  return deriveCheckResult({
    check,
    files: FILES,
    headSha: 'head',
    verdict: { findings, status: 'fail', summary: 'Found some.' },
  });
};

describe('deriveCheckResult', () => {
  describe('when the agent passes', () => {
    it('is a pass', () => {
      const result = deriveCheckResult({
        check: CHECK,
        files: FILES,
        headSha: 'head',
        verdict: { findings: [], status: 'pass', summary: 'Fine.' },
      });

      expect(result).toEqual({
        headSha: 'head',
        invalidFindings: 0,
        kind: 'pass',
        slug: 'readonly',
        summary: 'Fine.',
      });
    });
  });

  describe('when a finding sits on an added line', () => {
    it('keeps it with its suggestion and a fingerprint', () => {
      const result = derive([finding({})]);

      expect(result.kind === 'fail' && result.findings).toEqual([
        {
          ...finding({}),
          fingerprint: fingerprintFinding({
            lines: ['  id: string;'],
            message: 'Not readonly.',
            path: 'a.ts',
            slug: 'readonly',
          }),
        },
      ]);
    });
  });

  describe('when a finding misses the added lines', () => {
    it('demotes it and clears its suggestion', () => {
      const result = derive([finding({ line: 1 })]);

      expect(result.kind).toBe('fail');
      expect(result.kind === 'fail' && result.findings).toEqual([]);
      expect(
        result.kind === 'fail' && result.demoted[0]?.suggestion,
      ).toBeNull();
    });
  });

  describe('when every finding names a file outside the slice', () => {
    it('is a pass that counts them as invalid', () => {
      const result = derive([finding({ path: 'other.ts' })]);

      expect(result).toMatchObject({ invalidFindings: 1, kind: 'pass' });
    });
  });

  describe('when the suggestion equals the current line', () => {
    it('clears it', () => {
      const result = derive([finding({ suggestion: '  id: string;' })]);

      expect(
        result.kind === 'fail' && result.findings[0]?.suggestion,
      ).toBeNull();
    });
  });

  describe('when the agent echoed the defang character', () => {
    it('strips it from the suggestion', () => {
      const result = derive([
        finding({ suggestion: '  readonly id: string;⁠' }),
      ]);

      expect(result.kind === 'fail' && result.findings[0]?.suggestion).toBe(
        '  readonly id: string;',
      );
    });
  });

  describe('when findings exceed maxFindings', () => {
    it('keeps errors first and counts the rest', () => {
      const result = derive(
        [
          finding({ message: 'Warn.', severity: 'warning' }),
          finding({ message: 'Err.' }),
        ],
        { ...CHECK, maxFindings: 1 },
      );

      expect(
        result.kind === 'fail' && result.findings.map((f) => f.message),
      ).toEqual(['Err.']);
      expect(result.kind === 'fail' && result.omitted).toBe(1);
    });
  });

  describe('when two findings are identical', () => {
    it('keeps one', () => {
      const result = derive([finding({}), finding({})]);

      expect(result.kind === 'fail' && result.findings).toHaveLength(1);
    });
  });
});

describe('fingerprintFinding', () => {
  it('ignores whitespace differences in the flagged lines', () => {
    const base = { message: 'm', path: 'a.ts', slug: 's' };

    expect(fingerprintFinding({ ...base, lines: ['  a   b'] })).toBe(
      fingerprintFinding({ ...base, lines: ['a b'] }),
    );
  });
});
