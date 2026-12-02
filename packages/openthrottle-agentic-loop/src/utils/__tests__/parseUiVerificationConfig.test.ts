import { describe, expect, it } from 'vitest';

import { parseUiVerificationConfig } from '../parseUiVerificationConfig.ts';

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
