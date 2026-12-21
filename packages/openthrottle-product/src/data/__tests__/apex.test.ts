import { describe, expect, it } from 'vitest';

import { APEX_PROFILE } from '../apex';

const cards = [...APEX_PROFILE.features, ...APEX_PROFILE.upcoming];

describe('APEX_PROFILE', () => {
  it('has no empty field', () => {
    const strings = [
      ...Object.values(APEX_PROFILE).filter((value) => {
        return typeof value === 'string';
      }),
      ...APEX_PROFILE.agents,
      ...cards.flatMap((card) => {
        return [card.body, card.title];
      }),
    ];

    expect(APEX_PROFILE.features.length).toBeGreaterThan(0);
    expect(APEX_PROFILE.upcoming.length).toBeGreaterThan(0);

    for (const value of strings) {
      expect(value.trim()).not.toBe('');
    }
  });

  it('installs with the exact brew command', () => {
    expect(APEX_PROFILE.installCommand).toBe(
      'brew install --cask openthrottle/tap/openthrottle',
    );
  });

  it('lists the iPhone companion as upcoming, not as a feature', () => {
    const [phone] = APEX_PROFILE.upcoming;

    expect(phone?.body.startsWith('Coming soon')).toBe(true);

    for (const feature of APEX_PROFILE.features) {
      expect(`${feature.title} ${feature.body}`).not.toMatch(/iphone|intel/i);
    }
  });
});
