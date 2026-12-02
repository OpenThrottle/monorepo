import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  parseUiEvidenceReport,
  readUiEvidenceReport,
} from '../readUiEvidenceReport.ts';
import { makeUiVerifyPath, makeUiVerifyReport } from './ui-report-fixtures.ts';

const REPORT = makeUiVerifyReport([
  makeUiVerifyPath('/evals', {
    consoleErrors: ['boom', 'bang'],
    screenshot: '.ot-loop/evidence/1/evals.png',
  }),
  makeUiVerifyPath('/x', { passed: false }),
]);
const VALID = JSON.stringify(REPORT);

describe('parseUiEvidenceReport', () => {
  describe('when the report is valid', () => {
    it('returns the full report the CLI wrote', () => {
      expect(parseUiEvidenceReport(VALID)).toEqual(REPORT);
    });

    it('accepts a report that forced a colour scheme', () => {
      const text = JSON.stringify({ ...REPORT, colorScheme: 'dark' });

      expect(parseUiEvidenceReport(text)?.colorScheme).toBe('dark');
    });
  });

  describe('when the report is malformed', () => {
    const withPath = (patch: Record<string, unknown>): string => {
      return JSON.stringify({
        ...REPORT,
        paths: [{ ...makeUiVerifyPath('/a'), ...patch }],
      });
    };

    it.each([
      ['not json', '{nope'],
      ['not an object', '[]'],
      ['no paths array', JSON.stringify({ ...REPORT, paths: 3 })],
      ['a wrong version', JSON.stringify({ ...REPORT, version: 2 })],
      ['an unknown viewport', JSON.stringify({ ...REPORT, viewport: 'tv' })],
      ['a missing baseUrl', JSON.stringify({ ...REPORT, baseUrl: undefined })],
      ['a path entry without a path', withPath({ path: undefined })],
      ['non-string console errors', withPath({ consoleErrors: [1] })],
      ['a bad expectation', withPath({ expectations: [{ kind: 'css' }] })],
      ['a bad failed request', withPath({ failedRequests: [{ url: 1 }] })],
      ['a non-boolean passed', withPath({ passed: 'yes' })],
    ])('returns undefined for %s', (_label, text) => {
      expect(parseUiEvidenceReport(text)).toBeUndefined();
    });
  });
});

describe('readUiEvidenceReport', () => {
  let dir = '';

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'ui-report-'));
  });

  afterEach(async () => {
    await rm(dir, { force: true, recursive: true });
  });

  it('reads report.json from the evidence directory', async () => {
    await writeFile(join(dir, 'report.json'), VALID, 'utf8');

    expect((await readUiEvidenceReport(dir))?.paths).toHaveLength(2);
  });

  it('is undefined when there is no report.json', async () => {
    expect(await readUiEvidenceReport(dir)).toBeUndefined();
  });

  it('is undefined when report.json is malformed', async () => {
    await writeFile(join(dir, 'report.json'), '{nope', 'utf8');

    expect(await readUiEvidenceReport(dir)).toBeUndefined();
  });
});
