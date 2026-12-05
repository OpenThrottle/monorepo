/**
 * @description Heal backfill for the UI user: `setup_environment.ts` keeps an existing
 * `.env`, so a checkout set up before the UI user existed never received
 * `OPENTHROTTLE_BOOTSTRAP_UI_USER_*` (docs/workflows/ot-loop-job.md § 14). This appends
 * each key that is ABSENT from the root `.env`, taking the line from the root
 * `.env.default`. A key that is present is never touched, even when empty (an
 * empty password is how a developer turns the UI user off).
 *
 * Dependency-free (node builtins + ./env.ts only): heal runs under bare Node.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { firstEnvMatch } from './env.ts';

/** @description The env keys that carry the UI user's sign-in (email, then password). */
export const UI_USER_ENV_KEYS: readonly string[] = [
  'OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL',
  'OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD',
];

/**
 * @description Append each UI user key missing from `<root>/.env`, copying its line from
 * `<root>/.env.default` (quotes kept). Returns the keys added (empty = no-op).
 * A missing `.env` or `.env.default`, or a key `.env.default` lacks, is skipped.
 */
export const backfillUiUserEnv = (root: string): string[] => {
  const envPath = join(root, '.env');
  const defaultPath = join(root, '.env.default');

  if (!existsSync(envPath) || !existsSync(defaultPath)) {
    return [];
  }

  const defaults = readFileSync(defaultPath, 'utf8');
  const original = readFileSync(envPath, 'utf8');
  let contents = original;
  const added: string[] = [];

  for (const key of UI_USER_ENV_KEYS) {
    const line = firstEnvMatch(defaults, key);

    if (line === undefined || firstEnvMatch(original, key) !== undefined) {
      continue;
    }

    const separator = contents === '' || contents.endsWith('\n') ? '' : '\n';

    contents = `${contents}${separator}${key}=${line}\n`;
    added.push(key);
  }

  if (added.length > 0) {
    writeFileSync(envPath, contents);
  }

  return added;
};

/** @description The follow-up line printed after a back-fill: the user still has to be seeded. */
export const UI_USER_SEED_HINT = `run \`pnpm database:bootstrap-default-user\` to seed the UI user`;
