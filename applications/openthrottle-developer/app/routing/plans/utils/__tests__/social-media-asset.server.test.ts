// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import {
  parseByteRange,
  parseSocialMediaAssetName,
  serveSocialMediaAsset,
} from '~/routing/plans/utils/social-media-asset.server';

const HASH = 'ab12'.repeat(16);
const BYTES = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

describe('parseSocialMediaAssetName', () => {
  test.each(['png', 'jpg', 'jpeg', 'mp4'])(
    'accepts a hash with .%s',
    (extension) => {
      const result = parseSocialMediaAssetName(`${HASH}.${extension}`);

      expect(result).toEqual({
        ok: true,
        value: { extension, specHash: HASH },
      });
    },
  );

  test.each([
    ['uppercase hex', `${HASH.toUpperCase()}.png`],
    ['a short hash', `${HASH.slice(1)}.png`],
    ['a long hash', `${HASH}0.png`],
    ['a non-hex hash', `${'g'.repeat(64)}.png`],
    ['a traversal', `../../etc/passwd.png`],
    ['a separator', `${HASH}/x.png`],
    ['a disallowed extension', `${HASH}.svg`],
    ['a double extension', `${HASH}.png.exe`],
    ['no extension', HASH],
    ['an empty name', ''],
  ])('rejects %s', (_label, name) => {
    expect(parseSocialMediaAssetName(name).ok).toBe(false);
  });
});

describe('parseByteRange', () => {
  test('serves the whole file without a header', () => {
    expect(parseByteRange(null, 10)).toEqual({ kind: 'full' });
  });

  test('resolves open and closed ranges, clamped to the size', () => {
    expect(parseByteRange('bytes=2-4', 10)).toEqual({
      end: 4,
      kind: 'range',
      start: 2,
    });
    expect(parseByteRange('bytes=4-', 10)).toEqual({
      end: 9,
      kind: 'range',
      start: 4,
    });
    expect(parseByteRange('bytes=4-99', 10)).toEqual({
      end: 9,
      kind: 'range',
      start: 4,
    });
  });

  test('resolves a suffix range', () => {
    expect(parseByteRange('bytes=-3', 10)).toEqual({
      end: 9,
      kind: 'range',
      start: 7,
    });
  });

  test('refuses a start past the end', () => {
    expect(parseByteRange('bytes=10-', 10)).toEqual({ kind: 'unsatisfiable' });
  });

  test('ignores a header it cannot parse', () => {
    expect(parseByteRange('bytes=1-2,4-5', 10)).toEqual({ kind: 'full' });
  });
});

describe('serveSocialMediaAsset', () => {
  let dir = '';

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'social-media-'));
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${HASH}.png`), BYTES);
    await writeFile(join(dir, `${HASH}.mp4`), BYTES);
  });

  afterAll(async () => {
    await rm(dir, { force: true, recursive: true });
  });

  test('serves a png with its content type', async () => {
    const response = await serveSocialMediaAsset({
      dir,
      name: `${HASH}.png`,
      rangeHeader: null,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(BYTES);
  });

  test('answers a Range request with 206 and the slice', async () => {
    const response = await serveSocialMediaAsset({
      dir,
      name: `${HASH}.mp4`,
      rangeHeader: 'bytes=2-4',
    });

    expect(response.status).toBe(206);
    expect(response.headers.get('content-type')).toBe('video/mp4');
    expect(response.headers.get('content-range')).toBe('bytes 2-4/10');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      Uint8Array.from([2, 3, 4]),
    );
  });

  test('answers an unsatisfiable Range with 416', async () => {
    const response = await serveSocialMediaAsset({
      dir,
      name: `${HASH}.mp4`,
      rangeHeader: 'bytes=50-',
    });

    expect(response.status).toBe(416);
    expect(response.headers.get('content-range')).toBe('bytes */10');
  });

  test('answers 404 for a valid name whose file is missing', async () => {
    const response = await serveSocialMediaAsset({
      dir,
      name: `${HASH}.jpg`,
      rangeHeader: null,
    });

    expect(response.status).toBe(404);
  });

  test('answers 400 for a bad name without touching the disk', async () => {
    const response = await serveSocialMediaAsset({
      dir,
      name: '../../secret.png',
      rangeHeader: null,
    });

    expect(response.status).toBe(400);
  });
});
