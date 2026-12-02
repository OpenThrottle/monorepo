import { describe, expect, it } from 'vitest';

import { HELP_TEXT } from '../../data/copy.ts';
import {
  DEFAULT_EVIDENCE_DIR,
  parseUiVerifyArgs,
  splitRoleExpectation,
} from '../args.ts';

describe('parseUiVerifyArgs', () => {
  describe('when --help is passed', () => {
    it('asks for help and nothing else', () => {
      expect(parseUiVerifyArgs(['--help'], {})).toEqual({ kind: 'help' });
    });

    it('documents that console errors alone do not fail the run', () => {
      expect(HELP_TEXT).toContain(`Console errors alone do NOT fail the run`);
    });
  });

  describe('defaults', () => {
    it('applies desktop, the default timeout and the default evidence dir', () => {
      const result = parseUiVerifyArgs(
        ['--base-url', 'http://localhost:1', '--path', '/'],
        {},
      );

      expect(result).toEqual({
        kind: 'ok',
        options: {
          allowRedirect: false,
          baseUrl: 'http://localhost:1',
          colorScheme: undefined,
          expectations: [],
          outDir: DEFAULT_EVIDENCE_DIR,
          paths: ['/'],
          storageState: undefined,
          timeoutMs: 30_000,
          viewport: 'desktop',
        },
      });
    });
  });

  describe('--allow-redirect', () => {
    it('turns on accepting a redirect away from the requested path', () => {
      const result = parseUiVerifyArgs(
        ['--base-url', 'http://localhost:1', '--path', '/', '--allow-redirect'],
        {},
      );

      expect(result).toMatchObject({
        kind: 'ok',
        options: { allowRedirect: true },
      });
    });
  });

  describe('env defaults', () => {
    it('reads base URL, storage state and evidence dir from OT_LOOP_UI_*', () => {
      const result = parseUiVerifyArgs(['--path', '/a'], {
        OT_LOOP_UI_BASE_URL: 'http://localhost:2',
        OT_LOOP_UI_EVIDENCE_DIR: '.ot-loop/evidence/t1/',
        OT_LOOP_UI_STORAGE_STATE: '.ot-loop/ui/storage-state.json',
      });

      expect(result).toMatchObject({
        kind: 'ok',
        options: {
          baseUrl: 'http://localhost:2',
          outDir: '.ot-loop/evidence/t1/',
          storageState: '.ot-loop/ui/storage-state.json',
        },
      });
    });

    it('lets a flag win over the env', () => {
      const result = parseUiVerifyArgs(
        ['--base-url', 'http://localhost:3', '--path', '/', '--out', 'o'],
        {
          OT_LOOP_UI_BASE_URL: 'http://localhost:2',
          OT_LOOP_UI_EVIDENCE_DIR: 'e',
        },
      );

      expect(result).toMatchObject({
        options: { baseUrl: 'http://localhost:3', outDir: 'o' },
      });
    });
  });

  describe('repeatable flags', () => {
    it('collects paths and every expectation kind', () => {
      const result = parseUiVerifyArgs(
        [
          '--base-url=http://localhost:1',
          '--path=/a',
          '--path=/b',
          '--expect-testid=One',
          '--expect-testid=Two',
          '--expect-role=button:Save',
          '--expect-text=Hello',
          '--viewport=mobile',
          '--color-scheme=dark',
          '--timeout=5000',
        ],
        {},
      );

      expect(result).toMatchObject({
        kind: 'ok',
        options: {
          colorScheme: 'dark',
          expectations: [
            { kind: 'testid', value: 'One' },
            { kind: 'testid', value: 'Two' },
            { kind: 'role', value: 'button:Save' },
            { kind: 'text', value: 'Hello' },
          ],
          paths: ['/a', '/b'],
          timeoutMs: 5000,
          viewport: 'mobile',
        },
      });
    });
  });

  describe('errors', () => {
    const cases: readonly (readonly [string, readonly string[]])[] = [
      ['--base-url is required', ['--path', '/']],
      ['not a valid URL', ['--base-url', 'nope', '--path', '/']],
      ['at least one --path', ['--base-url', 'http://localhost:1']],
      [
        '--viewport must be',
        ['--base-url', 'http://localhost:1', '--path', '/', '--viewport', 'tv'],
      ],
      [
        '--color-scheme must be',
        [
          '--base-url',
          'http://localhost:1',
          '--path',
          '/',
          '--color-scheme',
          'x',
        ],
      ],
      [
        '--timeout must be',
        ['--base-url', 'http://localhost:1', '--path', '/', '--timeout', '0'],
      ],
      [
        '--expect-role needs a role',
        [
          '--base-url',
          'http://localhost:1',
          '--path',
          '/',
          '--expect-role',
          ':x',
        ],
      ],
      [
        'Unknown option',
        ['--base-url', 'http://localhost:1', '--path', '/', '--bogus'],
      ],
    ];

    it.each(cases)('reports %s', (fragment, argv) => {
      const result = parseUiVerifyArgs(argv, {});

      expect(result.kind).toBe('error');

      if (result.kind === 'error') {
        expect(result.message).toContain(fragment);
      }
    });
  });
});

describe('splitRoleExpectation', () => {
  it('returns only a role when there is no colon', () => {
    expect(splitRoleExpectation('heading')).toEqual({
      name: undefined,
      role: 'heading',
    });
  });

  it('splits on the first colon only', () => {
    expect(splitRoleExpectation('link:Docs: intro')).toEqual({
      name: 'Docs: intro',
      role: 'link',
    });
  });
});
