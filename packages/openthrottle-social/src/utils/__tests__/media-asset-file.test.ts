import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { expandHomePath, readMediaAssetFile } from '../media-asset-file.ts';

let dir: string | undefined;

afterEach(async () => {
  if (dir !== undefined) {
    await rm(dir, { force: true, recursive: true });
    dir = undefined;
  }
});

describe('expandHomePath', () => {
  it('expands a leading ~/ to the home directory', () => {
    expect(expandHomePath('~/a/b.png')).toBe(join(homedir(), 'a/b.png'));
  });

  it('leaves any other path alone', () => {
    expect(expandHomePath('/abs/b.png')).toBe('/abs/b.png');
    expect(expandHomePath('rel/b.png')).toBe('rel/b.png');
  });
});

describe('readMediaAssetFile', () => {
  it('reads the bytes of an existing file', async () => {
    dir = await mkdtemp(join(tmpdir(), 'media-asset-'));
    await writeFile(join(dir, 'a.png'), Buffer.from([1, 2, 3]));

    const read = await readMediaAssetFile(join(dir, 'a.png'));

    expect(read).toEqual({ ok: true, value: new Uint8Array([1, 2, 3]) });
  });

  it('returns an error for a missing file instead of throwing', async () => {
    const read = await readMediaAssetFile('/nonexistent/for/sure.png');

    expect(read.ok).toBe(false);
  });
});
