import { describe, expect, it } from 'vitest';

import type { CheckResult, PostedFinding } from '../../types/verdict.ts';
import {
  buildCheckReportOutput,
  buildReviewComments,
  conclusionFor,
  fingerprintMarker,
  neutralizeMentions,
  openFingerprints,
} from '../github-output.ts';

const FINDING: PostedFinding = {
  endLine: 4,
  fingerprint: 'abc',
  line: 3,
  message: 'Ask @octocat.',
  path: 'a.ts',
  severity: 'warning',
  suggestion: 'const s = ```x```;',
};

const fail = (findings: readonly PostedFinding[]): CheckResult => {
  return {
    demoted: [],
    findings,
    headSha: 'h',
    invalidFindings: 0,
    kind: 'fail',
    omitted: 0,
    slug: 's',
    summary: 'Sum.',
  };
};

describe('conclusionFor', () => {
  const error: CheckResult = {
    detail: 'd',
    headSha: 'h',
    invalidFindings: 0,
    kind: 'error',
    reason: 'timeout',
    slug: 's',
  };

  it.each([
    ['a warning-only fail, blocking', fail([FINDING]), 'blocking', 'neutral'],
    [
      'an error fail, blocking',
      fail([{ ...FINDING, severity: 'error' }]),
      'blocking',
      'failure',
    ],
    [
      'an error fail, advisory',
      fail([{ ...FINDING, severity: 'error' }]),
      'advisory',
      'neutral',
    ],
    ['a run error, blocking', error, 'blocking', 'failure'],
    ['a run error, advisory', error, 'advisory', 'neutral'],
  ] as const)('maps %s', (_label, result, mode, expected) => {
    expect(conclusionFor(result, mode)).toBe(expected);
  });
});

describe('neutralizeMentions', () => {
  it('breaks a mention without changing an email-free text otherwise', () => {
    expect(neutralizeMentions('hi @octocat')).toBe('hi @⁠octocat');
  });
});

describe('buildCheckReportOutput', () => {
  it('annotates findings and puts notes in the summary', () => {
    const output = buildCheckReportOutput({
      description: 'Rule.',
      mode: 'advisory',
      notes: ['Edited.'],
      result: fail([FINDING]),
      title: 'Readonly',
    });

    expect(output.annotations).toEqual([
      {
        endLine: 4,
        level: 'warning',
        message: 'Ask @octocat.',
        path: 'a.ts',
        startLine: 3,
        title: 'Readonly',
      },
    ]);
    expect(output.summary).toContain('`a.ts:3-4`');
    expect(output.summary).toContain('Edited.');
  });
});

describe('buildReviewComments', () => {
  it('fences a suggestion with more backticks than it contains', () => {
    const [comment] = buildReviewComments({
      existing: new Set(),
      includeAll: false,
      result: fail([FINDING]),
    });

    expect(comment).toMatchObject({ line: 4, path: 'a.ts', startLine: 3 });
    expect(comment?.body).toContain('````suggestion\nconst s = ```x```;\n````');
    expect(comment?.body).toContain(fingerprintMarker('abc'));
  });

  describe('when a finding has no suggestion', () => {
    it('is commented only when the reporter cannot annotate', () => {
      const result = fail([{ ...FINDING, suggestion: null }]);

      expect(
        buildReviewComments({ existing: new Set(), includeAll: false, result }),
      ).toEqual([]);
      expect(
        buildReviewComments({ existing: new Set(), includeAll: true, result }),
      ).toHaveLength(1);
    });
  });
});

describe('openFingerprints', () => {
  it('reads markers from current comments only', () => {
    const found = openFingerprints([
      { body: `a ${fingerprintMarker('one')}`, isOutdated: false },
      { body: `b ${fingerprintMarker('two')}`, isOutdated: true },
      { body: 'plain', isOutdated: false },
    ]);

    expect([...found]).toEqual(['one']);
  });
});
