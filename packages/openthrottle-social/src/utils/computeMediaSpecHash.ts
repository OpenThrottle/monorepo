import { createHash } from 'node:crypto';

import type { MediaSpec, Result } from '../types/social-post.ts';
import { getMediaSpecHashInput } from './getMediaSpecHashInput.ts';
import type { GitRunner } from './runGit.ts';

/**
 * @description The repo paths whose git tree hashes go into a spec hash: the app being
 * photographed, the showroom that drives it, and the demo snapshot it shows.
 * @public
 */
export const MEDIA_SPEC_HASH_PATHS: readonly string[] = [
  'applications/openthrottle-developer',
  'packages/openthrottle-showroom',
  'packages/openthrottle-showroom/src/snapshot/data',
];

/**
 * @description The current spec hash: sha256 over the spec's canonical JSON and the git tree hash
 * of each of {@link MEDIA_SPEC_HASH_PATHS} at `HEAD`. A change to the spec, the app, the showroom
 * or the demo data gives a new hash, which marks an earlier render stale. `git` runs in `repoRoot`.
 * @public
 */
export const computeMediaSpecHash = async (options: {
  readonly git: GitRunner;
  readonly repoRoot: string;
  readonly spec: MediaSpec;
}): Promise<Result<string, string>> => {
  const hash = createHash('sha256');

  hash.update(getMediaSpecHashInput(options.spec));

  // Sequential on purpose: the order of the paths is part of what is hashed.
  for (const path of MEDIA_SPEC_HASH_PATHS) {
    // eslint-disable-next-line no-await-in-loop -- see above
    const tree = await options.git(
      ['rev-parse', `HEAD:${path}`],
      options.repoRoot,
    );

    if (!tree.ok) {
      return {
        error: `could not read the git tree hash of ${path}: ${tree.error}`,
        ok: false,
      };
    }

    hash.update(`\n${path}=${tree.value}`);
  }

  return { ok: true, value: hash.digest('hex') };
};
