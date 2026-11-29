/**
 * @description `pnpm run social:media-catalog -- --write | --check`: regenerates the media catalog
 * the social package validates drafts against (`packages/openthrottle-social/src/data/media-catalog.ts`)
 * from the showroom flow registry. `--write` rewrites the file; `--check` exits 1 when the committed
 * file has drifted from the registry. Exit codes: 0 in sync (or written), 1 drift, 2 usage or an
 * unreadable input.
 */
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { toErrorMessage } from '@openthrottle/nodejs-utils';
import { EXIT_CODES } from '@openthrottle/openthrottle-social';

import { buildMediaCatalog } from '../runner/buildMediaCatalog.ts';
import { readGatedPrefixes } from '../runner/readGatedPrefixes.ts';
import { renderMediaCatalogFile } from '../runner/renderMediaCatalogFile.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const catalogPath = join(
  root,
  'packages/openthrottle-social/src/data/media-catalog.ts',
);
const middlewarePath = join(
  root,
  'packages/react-router-auth/src/utils/middleware.ts',
);
const mode = process.argv.slice(2).find((arg) => arg !== '--');

const fail = (message: string): never => {
  console.error(`media-catalog: ${message}`);

  return process.exit(EXIT_CODES.config);
};

if (mode !== '--write' && mode !== '--check') {
  fail('pass --write to regenerate the catalog or --check to verify it');
}

const middleware = await readFile(middlewarePath, 'utf8').catch(
  (error: unknown) =>
    fail(`cannot read ${middlewarePath}: ${toErrorMessage(error)}`),
);
const prefixes = readGatedPrefixes(middleware);

if (!prefixes.ok) {
  fail(prefixes.error);
}

const raw = renderMediaCatalogFile(
  buildMediaCatalog(prefixes.ok ? prefixes.value : []),
);
const formatted = spawnSync(
  'pnpm',
  ['exec', 'prettier', '--stdin-filepath', catalogPath],
  { cwd: root, encoding: 'utf8', input: raw },
);

if (formatted.status !== 0) {
  fail(`prettier failed: ${formatted.stderr}`);
}

if (mode === '--write') {
  await writeFile(catalogPath, formatted.stdout);
  console.log(`media-catalog: wrote ${catalogPath}`);
  process.exit(EXIT_CODES.ok);
}

const committed = await readFile(catalogPath, 'utf8').catch(() => '');

if (committed === formatted.stdout) {
  console.log(
    'media-catalog: the committed catalog matches the showroom registry',
  );
  process.exit(EXIT_CODES.ok);
}

console.error(
  'media-catalog: packages/openthrottle-social/src/data/media-catalog.ts has drifted from the showroom registry. Run `pnpm run social:media-catalog -- --write` and commit the result.',
);
process.exit(EXIT_CODES.failed);
