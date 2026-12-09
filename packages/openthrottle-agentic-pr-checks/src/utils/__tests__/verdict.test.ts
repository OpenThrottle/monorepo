import { describe, expect, it } from 'vitest';

import { extractLastVerdictBlock, parseAgentVerdict } from '../verdict.ts';

const block = (json: string): string => {
  return `\`\`\`ot-verdict\n${json}\n\`\`\``;
};

const FINDING = {
  endLine: null,
  line: 3,
  message: 'Not readonly.',
  path: 'a.ts',
  severity: 'error',
  suggestion: '  readonly id: string;',
};

describe('extractLastVerdictBlock', () => {
  it('returns the last block', () => {
    const output = `${block('{"a":1}')}\nthen\n${block('{"b":2}')}`;

    expect(extractLastVerdictBlock(output)).toBe('{"b":2}');
  });

  describe('when the block never closes', () => {
    it('returns undefined', () => {
      expect(extractLastVerdictBlock('```ot-verdict\n{}')).toBeUndefined();
    });
  });
});

describe('parseAgentVerdict', () => {
  describe('when there is no block', () => {
    it('is a no-verdict', () => {
      expect(parseAgentVerdict('All good!').kind).toBe('no-verdict');
    });
  });

  describe('when the block is not JSON', () => {
    it('is an invalid verdict', () => {
      expect(parseAgentVerdict(block('{oops')).kind).toBe('invalid-verdict');
    });
  });

  describe('when the verdict is a pass', () => {
    it('parses it', () => {
      const result = parseAgentVerdict(
        block('{"findings":[],"status":"pass","summary":"Fine."}'),
      );

      expect(result).toEqual({
        kind: 'ok',
        verdict: { findings: [], status: 'pass', summary: 'Fine.' },
      });
    });
  });

  describe('when the verdict is a fail', () => {
    it('parses its findings', () => {
      const json = JSON.stringify({
        findings: [FINDING],
        status: 'fail',
        summary: 'One.',
      });
      const result = parseAgentVerdict(block(json));

      expect(result.kind === 'ok' && result.verdict.findings).toEqual([
        FINDING,
      ]);
    });
  });

  describe('when the shape contradicts the status', () => {
    it.each([
      [
        'a pass with findings',
        { findings: [FINDING], status: 'pass', summary: 'x' },
      ],
      [
        'a fail without findings',
        { findings: [], status: 'fail', summary: 'x' },
      ],
      [
        'an endLine before line',
        {
          findings: [{ ...FINDING, endLine: 1 }],
          status: 'fail',
          summary: 'x',
        },
      ],
    ])('rejects %s', (_label, verdict) => {
      expect(parseAgentVerdict(block(JSON.stringify(verdict))).kind).toBe(
        'invalid-verdict',
      );
    });
  });
});
