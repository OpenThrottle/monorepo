import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  clearReviewResultFile,
  parseReviewResult,
  readReviewResultFile,
} from '../review-result.ts';

const finding = {
  id: 'dup-02',
  location: 'a.ts:1',
  message: 'm',
  rule: null,
  severity: 'suggestion',
};
const valid = {
  findings: [finding],
  outOfScope: ['x.ts:1 · place-01'],
  reason: ' did it ',
  status: 'reviewed',
  version: 1,
};

const errorOf = (value: unknown): string => {
  const read = parseReviewResult(
    typeof value === 'string' ? value : JSON.stringify(value),
  );

  return read.kind === 'malformed' ? read.error : `not malformed: ${read.kind}`;
};

describe('parseReviewResult', () => {
  it('returns missing for undefined', () => {
    expect(parseReviewResult(undefined)).toEqual({ kind: 'missing' });
  });

  it('returns ok, trims the reason and ignores unknown keys', () => {
    const read = parseReviewResult(JSON.stringify({ ...valid, extra: 1 }));

    expect(read).toEqual({
      kind: 'ok',
      result: {
        findings: [finding],
        outOfScope: ['x.ts:1 · place-01'],
        reason: 'did it',
        status: 'reviewed',
      },
    });
  });

  it('accepts a failed status', () => {
    expect(
      parseReviewResult(JSON.stringify({ ...valid, status: 'failed' })).kind,
    ).toBe('ok');
  });

  describe('malformed', () => {
    it('names invalid JSON and non-objects', () => {
      expect(errorOf('{nope')).toMatch(/not valid JSON/);
      expect(errorOf('[]')).toMatch(/JSON object/);
    });

    it('rejects a wrong version and status', () => {
      expect(errorOf({ ...valid, version: 2 })).toMatch(/version/);
      expect(errorOf({ ...valid, status: 'done' })).toMatch(/status/);
    });

    it('rejects an empty or oversized reason', () => {
      expect(errorOf({ ...valid, reason: '  ' })).toMatch(/reason/);
      expect(errorOf({ ...valid, reason: 'x'.repeat(2001) })).toMatch(/reason/);
    });

    it('rejects bad findings by field', () => {
      expect(errorOf({ ...valid, findings: 'x' })).toMatch(/findings must/);
      expect(errorOf({ ...valid, findings: Array(51).fill(finding) })).toMatch(
        /at most 50/,
      );
      expect(
        errorOf({ ...valid, findings: [{ ...finding, severity: 'nit' }] }),
      ).toMatch(/findings\[0\]\.severity/);
      expect(
        errorOf({ ...valid, findings: [{ ...finding, id: 'x'.repeat(41) }] }),
      ).toMatch(/findings\[0\]\.id/);
      expect(
        errorOf({ ...valid, findings: [{ ...finding, location: '' }] }),
      ).toMatch(/location/);
      expect(
        errorOf({
          ...valid,
          findings: [{ ...finding, message: 'x'.repeat(1001) }],
        }),
      ).toMatch(/message/);
      expect(
        errorOf({ ...valid, findings: [{ ...finding, rule: 3 }] }),
      ).toMatch(/rule/);
    });

    it('rejects bad outOfScope', () => {
      expect(errorOf({ ...valid, outOfScope: Array(21).fill('x') })).toMatch(
        /at most 20/,
      );
      expect(errorOf({ ...valid, outOfScope: [1] })).toMatch(/outOfScope\[0\]/);
    });
  });
});

describe('review result file', () => {
  let cwd: string | undefined;

  afterEach(async () => {
    if (cwd !== undefined) {
      await rm(cwd, { force: true, recursive: true });
    }
  });

  it('reads and parses the file, then deletes it; a missing file is missing', async () => {
    cwd = await mkdtemp(join(tmpdir(), 'ot-review-'));
    await mkdir(join(cwd, '.ot-loop'));

    const path = join(cwd, '.ot-loop', 'review.json');

    await writeFile(path, JSON.stringify(valid));

    expect((await readReviewResultFile(cwd)).kind).toBe('ok');
    await expect(readFile(path)).rejects.toThrow();
    expect(await readReviewResultFile(cwd)).toEqual({ kind: 'missing' });
  });

  it('clears the file', async () => {
    cwd = await mkdtemp(join(tmpdir(), 'ot-review-'));
    await mkdir(join(cwd, '.ot-loop'));

    const path = join(cwd, '.ot-loop', 'review.json');

    await writeFile(path, '{}');
    await clearReviewResultFile(cwd);

    await expect(readFile(path)).rejects.toThrow();
  });
});
