import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { backfillUiUserEnv, UI_USER_ENV_KEYS } from '../utils/ui-user-env.ts';

const DEFAULTS = [
  'OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL="ui-verify@openthrottle.ai"',
  'OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD="ReadOnlyThrottle2026!"',
  '',
].join('\n');

const makeCheckout = (env: string): string => {
  const root = mkdtempSync(join(tmpdir(), 'ot-ui-user-env-'));

  writeFileSync(join(root, '.env'), env);
  writeFileSync(join(root, '.env.default'), DEFAULTS);

  return root;
};

const readEnv = (root: string): string => { return readFileSync(join(root, '.env'), 'utf8'); }; // prettier-ignore

describe('backfillUiUserEnv', () => {
  it('appends both missing keys from .env.default', () => {
    const root = makeCheckout('FOO=bar');

    expect(backfillUiUserEnv(root)).toEqual([...UI_USER_ENV_KEYS]);
    expect(readEnv(root)).toBe(`FOO=bar\n${DEFAULTS}`);
  });

  it('leaves present keys alone, even an empty password', () => {
    const env = [
      'OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL=me@example.com',
      'OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD=',
      '',
    ].join('\n');
    const root = makeCheckout(env);

    expect(backfillUiUserEnv(root)).toEqual([]);
    expect(readEnv(root)).toBe(env);
  });

  it('adds only the absent key', () => {
    const root = makeCheckout(
      'OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD=custom\n',
    );

    expect(backfillUiUserEnv(root)).toEqual([UI_USER_ENV_KEYS[0]]);
    expect(readEnv(root)).toBe(
      'OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD=custom\nOPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL="ui-verify@openthrottle.ai"\n',
    );
  });

  it('is idempotent', () => {
    const root = makeCheckout('FOO=bar\n');

    backfillUiUserEnv(root);
    const afterFirst = readEnv(root);

    expect(backfillUiUserEnv(root)).toEqual([]);
    expect(readEnv(root)).toBe(afterFirst);
  });

  it('is a no-op without a .env or .env.default', () => {
    const root = mkdtempSync(join(tmpdir(), 'ot-ui-user-env-'));

    expect(backfillUiUserEnv(root)).toEqual([]);
  });
});
