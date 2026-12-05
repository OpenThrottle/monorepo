import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { WorkerVerification } from '../../types/loop.ts';
import type { TaskUiVerification } from '../../types/ui-verification.ts';
import {
  describeUiVerification,
  getUiRequirements,
  judgeUiVerification,
  parseUiVerificationConfig,
  readUiEvidenceReport,
} from '../ui-verification.ts';
import { makeUiVerifyPath, makeUiVerifyReport } from './ui-report-fixtures.ts';

describe('getUiRequirements', () => {
  it('returns only the ui: lines, trimmed, prefix kept', () => {
    expect(
      getUiRequirements([
        'tests pass',
        '  ui: /evals shows the toolbar ',
        'UI: /x',
        'build ui: later',
        'ui:',
      ]),
    ).toEqual(['ui: /evals shows the toolbar', 'UI: /x', 'ui:']);
  });

  it('returns nothing when no line opts in', () => {
    expect(getUiRequirements(['a', 'b'])).toEqual([]);
    expect(getUiRequirements([])).toEqual([]);
  });
});

const REPORT = makeUiVerifyReport([
  makeUiVerifyPath('/a', { consoleErrors: ['x'] }),
  makeUiVerifyPath('/b', { consoleErrors: ['x', 'y'], passed: false }),
  makeUiVerifyPath('/c'),
]);

const outcome = (
  status: TaskUiVerification['status'],
  reason = 'because',
): TaskUiVerification => {
  return { evidence: [], reason, status };
};

describe('describeUiVerification', () => {
  describe('when the check passed', () => {
    it('counts the ui lines', () => {
      expect(
        describeUiVerification({
          attempt: 1,
          outcome: outcome('passed'),
          report: undefined,
          uiLineCount: 2,
        }),
      ).toBe('ui verify: passed — 2 ui line(s)');
    });
  });

  describe('when the check failed', () => {
    it('names the attempt and only the first reason line', () => {
      expect(
        describeUiVerification({
          attempt: 2,
          outcome: outcome('failed', 'toolbar missing\nsecond line'),
          report: undefined,
          uiLineCount: 2,
        }),
      ).toBe('ui verify: failed (attempt 2) — toolbar missing');
    });
  });

  describe('when the check was unavailable', () => {
    it('gives the reason', () => {
      expect(
        describeUiVerification({
          attempt: 1,
          outcome: outcome('unavailable', 'no browser'),
          report: undefined,
          uiLineCount: 1,
        }),
      ).toBe('ui verify: unavailable — no browser');
    });
  });

  describe('when a report was found', () => {
    it('appends the path and console-error counts', () => {
      expect(
        describeUiVerification({
          attempt: 1,
          outcome: outcome('passed'),
          report: REPORT,
          uiLineCount: 3,
        }),
      ).toBe('ui verify: passed — 3 ui line(s), 2/3 paths, 3 console errors');
    });
  });
});

const UI_TASK = { requirements: ['ui: /evals shows the toolbar', 'other'] };
const PLAIN_TASK = { requirements: ['unit test it'] };

const verification = (
  status: WorkerVerification['status'],
  reason = 'because',
  evidence: readonly string[] = [],
): WorkerVerification => {
  return { evidence, kind: 'ui', reason, status };
};

describe('judgeUiVerification', () => {
  describe('when the task has no ui: lines', () => {
    it('is not applicable and ignores any verification', () => {
      expect(judgeUiVerification(PLAIN_TASK, verification('failed'))).toEqual({
        kind: 'not_applicable',
      });
      expect(judgeUiVerification(PLAIN_TASK, undefined)).toEqual({
        kind: 'not_applicable',
      });
    });
  });

  describe('when the worker reported failed', () => {
    it('fails the attempt with the reported outcome', () => {
      expect(
        judgeUiVerification(
          UI_TASK,
          verification('failed', 'no toolbar', ['a.png']),
        ),
      ).toEqual({
        kind: 'failed',
        outcome: {
          evidence: ['a.png'],
          reason: 'no toolbar',
          status: 'failed',
        },
      });
    });
  });

  describe('when the worker reported passed', () => {
    it('records a Browser-verified line counting the ui lines', () => {
      expect(
        judgeUiVerification(UI_TASK, verification('passed', 'held', ['a.png'])),
      ).toEqual({
        kind: 'recorded',
        outcome: { evidence: ['a.png'], reason: 'held', status: 'passed' },
        summaryLine: 'Browser-verified: 1 ui line(s)',
      });
    });
  });

  describe('when the worker reported unavailable', () => {
    it('records Not browser-verified with the reason and keeps the evidence', () => {
      expect(
        judgeUiVerification(
          UI_TASK,
          verification('unavailable', 'no browser', ['b.png']),
        ),
      ).toEqual({
        kind: 'recorded',
        outcome: {
          evidence: ['b.png'],
          reason: 'no browser',
          status: 'unavailable',
        },
        summaryLine: 'Not browser-verified: no browser',
      });
    });
  });

  describe('when the worker reported nothing', () => {
    it('records unavailable with the no-report reason', () => {
      expect(judgeUiVerification(UI_TASK, undefined)).toEqual({
        kind: 'recorded',
        outcome: {
          evidence: [],
          reason: 'worker reported no verification',
          status: 'unavailable',
        },
        summaryLine: 'Not browser-verified: worker reported no verification',
      });
    });
  });
});

const EVIDENCE_REPORT = makeUiVerifyReport([
  makeUiVerifyPath('/evals', {
    consoleErrors: ['boom', 'bang'],
    screenshot: '.ot-loop/evidence/1/evals.png',
  }),
  makeUiVerifyPath('/x', { passed: false }),
]);
const VALID = JSON.stringify(EVIDENCE_REPORT);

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

const VALID_BLOCK = {
  auth: { kind: 'form', path: '/auth' },
  baseUrl: 'http://localhost:{uiPort}',
  readyPath: '/',
  serve: { start: ['start a', 'start b'], stop: ['stop'] },
};

describe('parseUiVerificationConfig', () => {
  describe('when the block is absent', () => {
    it('is absent (the feature is off)', () => {
      expect(parseUiVerificationConfig(undefined)).toEqual({ kind: 'absent' });
    });
  });

  describe('when the block is valid', () => {
    it('returns the config with form auth', () => {
      expect(parseUiVerificationConfig(VALID_BLOCK)).toEqual({
        config: VALID_BLOCK,
        kind: 'ok',
      });
    });

    it('reads the foreign-repo keys when present', () => {
      const block = {
        ...VALID_BLOCK,
        migrationsGlob: 'db/migrate/**',
        serve: { ...VALID_BLOCK.serve, isolate: 'make db-isolate' },
        verifyCommand: 'npm run verify-ui --',
      };

      expect(parseUiVerificationConfig(block)).toEqual({
        config: block,
        kind: 'ok',
      });
    });

    it('reads uiPort sources in order', () => {
      const block = {
        ...VALID_BLOCK,
        uiPort: {
          sources: [
            { file: '.env', key: 'APP_PORT' },
            { file: 'config/ports', key: 'PORT_BASE' },
          ],
        },
      };

      expect(parseUiVerificationConfig(block)).toEqual({
        config: block,
        kind: 'ok',
      });
    });

    it('leaves the foreign-repo keys undefined when not configured', () => {
      const result = parseUiVerificationConfig(VALID_BLOCK);

      expect(result).toMatchObject({
        config: {
          migrationsGlob: undefined,
          serve: { isolate: undefined },
          uiPort: undefined,
          verifyCommand: undefined,
        },
        kind: 'ok',
      });
    });

    it('accepts auth none and an empty serve.stop', () => {
      const result = parseUiVerificationConfig({
        ...VALID_BLOCK,
        auth: { kind: 'none' },
        serve: { start: ['s'], stop: [] },
      });

      expect(result).toMatchObject({
        config: { auth: { kind: 'none' }, serve: { start: ['s'], stop: [] } },
        kind: 'ok',
      });
    });
  });

  describe('when the block is malformed', () => {
    it.each([
      ['a non-object block', 'nope', 'must be an object'],
      ['a null block', null, 'must be an object'],
      ['a blank baseUrl', { ...VALID_BLOCK, baseUrl: '  ' }, '"baseUrl"'],
      [
        'a relative readyPath',
        { ...VALID_BLOCK, readyPath: 'x' },
        '"readyPath"',
      ],
      [
        'a blank serve.isolate',
        { ...VALID_BLOCK, serve: { ...VALID_BLOCK.serve, isolate: ' ' } },
        '"serve.isolate"',
      ],
      [
        'a non-string migrationsGlob',
        { ...VALID_BLOCK, migrationsGlob: 3 },
        '"migrationsGlob"',
      ],
      [
        'a blank verifyCommand',
        { ...VALID_BLOCK, verifyCommand: '' },
        '"verifyCommand"',
      ],
      ['a non-object uiPort', { ...VALID_BLOCK, uiPort: 'x' }, '"uiPort"'],
      [
        'non-array uiPort.sources',
        { ...VALID_BLOCK, uiPort: { sources: 'x' } },
        '"uiPort.sources"',
      ],
      [
        'empty uiPort.sources',
        { ...VALID_BLOCK, uiPort: { sources: [] } },
        '"uiPort.sources" must be a non-empty array',
      ],
      [
        'a uiPort source without a key',
        { ...VALID_BLOCK, uiPort: { sources: [{ file: '.env' }] } },
        '"uiPort.sources[0].key"',
      ],
      [
        'a uiPort source with a non-identifier key',
        {
          ...VALID_BLOCK,
          uiPort: { sources: [{ file: '.env', key: 'A-B' }] },
        },
        '"uiPort.sources[0].key"',
      ],
      [
        'an absolute uiPort file',
        {
          ...VALID_BLOCK,
          uiPort: { sources: [{ file: '/etc/ports', key: 'P' }] },
        },
        '"uiPort.sources[0].file"',
      ],
      [
        'a uiPort file escaping the worktree',
        {
          ...VALID_BLOCK,
          uiPort: { sources: [{ file: 'a/../../x', key: 'P' }] },
        },
        '"uiPort.sources[0].file"',
      ],
      ['no serve block', { ...VALID_BLOCK, serve: undefined }, '"serve"'],
      [
        'an empty serve.start',
        { ...VALID_BLOCK, serve: { start: [], stop: [] } },
        '"serve.start" must name at least one command',
      ],
      [
        'a blank serve.start command',
        { ...VALID_BLOCK, serve: { start: [' '], stop: [] } },
        '"serve.start" must be an array of non-empty strings',
      ],
      [
        'a non-array serve.stop',
        { ...VALID_BLOCK, serve: { start: ['s'], stop: 'x' } },
        '"serve.stop"',
      ],
      ['a missing auth', { ...VALID_BLOCK, auth: undefined }, '"auth"'],
      [
        'an unknown auth kind',
        { ...VALID_BLOCK, auth: { kind: 'magic' } },
        '"auth.kind"',
      ],
      [
        'a form auth without a path',
        { ...VALID_BLOCK, auth: { kind: 'form' } },
        '"auth.path"',
      ],
      [
        'a relative auth path',
        { ...VALID_BLOCK, auth: { kind: 'form', path: 'auth' } },
        '"auth.path"',
      ],
    ])('is invalid with %s', (_name, block, fragment) => {
      const result = parseUiVerificationConfig(block);

      expect(result.kind).toBe('invalid');
      expect(result).toMatchObject({
        message: expect.stringContaining(`"uiVerification" `),
      });
      expect(result).toMatchObject({
        message: expect.stringContaining(fragment),
      });
    });
  });
});
