import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import type { Result } from '../types/social-post.ts';

/**
 * @description A stored path as the filesystem reads it: a leading `~/` is the home directory.
 * @public
 */
export const expandHomePath = (path: string): string => {
  return path.startsWith('~/') ? join(homedir(), path.slice(2)) : path;
};

/**
 * @description Read a rendered asset by the path a task recorded (`~/` expanded). An error means
 * the file is missing or unreadable; nothing throws.
 * @public
 */
export const readMediaAssetFile = async (
  path: string,
): Promise<Result<Uint8Array<ArrayBuffer>, string>> => {
  try {
    const bytes = await readFile(expandHomePath(path));

    return { ok: true, value: new Uint8Array(bytes) };
  } catch (error) {
    return { error: toErrorMessage(error), ok: false };
  }
};
