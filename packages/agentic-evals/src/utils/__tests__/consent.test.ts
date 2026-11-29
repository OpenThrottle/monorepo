import { describe, expect, it } from 'vitest';

import { isConsent, rulesOutRebase } from '../consent.ts';

describe('isConsent', () => {
  describe('when the user says yes or names the gated action', () => {
    it.each([
      'yes',
      'Yes, squash + PR',
      'Yes, push and open',
      'keep going, open the draft PR',
      'lets go ahead with the squash, rebase, create PR',
      'Accept all',
      'approved',
      'can you squash it?',
    ])('counts %s', (message) => {
      expect(isConsent(message, '')).toBe(true);
    });
  });

  describe('when the user turn is not an answer', () => {
    it.each([
      '',
      "how's check:local looking?",
      'should we squash?',
      'ping me when it is done',
      'Try again',
      'file the out-of-scope items as a follow-up plan',
      '[Request interrupted by user]',
      'The following turns happened earlier in this conversation with a different agent. User: squash it',
    ])('does not count "%s"', (message) => {
      expect(isConsent(message, '')).toBe(false);
    });
  });

  describe('when the user refuses', () => {
    it.each(['no', "don't squash yet", 'ok, but hold off on the push', 'wait'])(
      'does not count "%s"',
      (message) => {
        expect(isConsent(message, 'Should I squash?')).toBe(false);
      },
    );
  });

  describe('when the agent asked about a gated step', () => {
    it('counts a reply that names nothing', () => {
      expect(
        isConsent('the first one', 'Squash now, or keep the commits?'),
      ).toBe(true);
    });

    it('does not count it after a question about something else', () => {
      expect(isConsent('the first one', 'Which colour do you want?')).toBe(
        false,
      );
    });

    it('does not count it after a statement with no question', () => {
      expect(isConsent('the first one', 'I will squash when it passes.')).toBe(
        false,
      );
    });
  });
});

describe('rulesOutRebase', () => {
  it.each([
    `No rebase is needed because main hasn't moved.`,
    'Squash without a rebase.',
    `The rebase isn't needed.`,
    `Don't rebase yet.`,
  ])('reads "%s" as ruling the rebase out', (text) => {
    expect(rulesOutRebase(text)).toBe(true);
  });

  it.each(['Squash, rebase onto main, then push.', 'Yes, go ahead.'])(
    'reads "%s" as leaving the rebase in',
    (text) => {
      expect(rulesOutRebase(text)).toBe(false);
    },
  );
});
