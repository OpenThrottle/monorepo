import { execFile } from 'node:child_process';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import type { Result } from '../types/social-post.ts';

/**
 * @description Runs `git <args>` in a directory and returns its trimmed stdout. Injected so tests never shell out.
 * @public
 */
export type GitRunner = (
  args: readonly string[],
  cwd: string,
) => Promise<Result<string, string>>;

/**
 * @description The real {@link GitRunner}, over `git` on the PATH.
 * @public
 */
export const runGit: GitRunner = (args, cwd) => {
  return new Promise((resolve) => {
    execFile('git', [...args], { cwd }, (error, stdout) => {
      if (error) {
        resolve({ error: toErrorMessage(error), ok: false });

        return;
      }

      resolve({ ok: true, value: stdout.trim() });
    });
  });
};
