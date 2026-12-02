import { describe, expect, it } from 'vitest';

import { isBrowserMissingError } from '../isBrowserMissingError.ts';

describe('isBrowserMissingError', () => {
  describe('when the message says the executable is missing', () => {
    it('recognises the Playwright missing-executable message', () => {
      expect(
        isBrowserMissingError(
          `browserType.launch: Executable doesn't exist at /x`,
        ),
      ).toBe(true);
    });

    it('matches regardless of case and surrounding output', () => {
      expect(
        isBrowserMissingError(
          `Error:\nbrowserType.launch: executable DOESN'T EXIST at /x\nrun install`,
        ),
      ).toBe(true);
    });
  });

  describe('when the launch failed for another reason', () => {
    it.each(['Target closed', 'spawn EACCES', ''])(
      'is false for %j',
      (text) => {
        expect(isBrowserMissingError(text)).toBe(false);
      },
    );
  });
});
