import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join, parse } from 'node:path';

import {
  OT_LOOP_DIR_NAME,
  OT_LOOP_GITIGNORE_CONTENT,
} from '../data/contract.ts';

/**
 * @description Finds the nearest `.ot-loop` directory at or above `dir` by path segments (the
 * directory need not exist on disk beyond `dir` itself); `undefined` when `dir` is not under one.
 */
const findOtLoopAncestor = (dir: string): string | undefined => {
  const { root } = parse(dir);
  let current = dir;

  while (current !== root) {
    if (parse(current).base === OT_LOOP_DIR_NAME) {
      return current;
    }

    current = dirname(current);
  }

  return undefined;
};

/**
 * @description When `outDir` sits under a `.ot-loop/` directory, makes sure that directory holds a
 * self-ignoring `.gitignore` of `*` so evidence from an interactive run can never be committed. Only
 * creates the file when missing; never overwrites one (the OT Loop job writes the same content).
 * @public
 */
export const ensureOtLoopGitignore = (outDir: string): void => {
  const otLoopDir = findOtLoopAncestor(outDir);

  if (otLoopDir === undefined) {
    return;
  }

  const file = join(otLoopDir, '.gitignore');

  if (existsSync(file)) {
    return;
  }

  writeFileSync(file, OT_LOOP_GITIGNORE_CONTENT, 'utf8');
};
