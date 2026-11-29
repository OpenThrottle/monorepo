/**
 * @description Server-only helpers behind `/resources/social-media/:asset`, which serves the
 * pictures and clips `social:media-render` writes to `~/.openthrottle/social-media`. The route
 * takes a spec hash and an allow-listed extension and nothing else: the file name is rebuilt from
 * those two, so no path, separator or traversal can reach the filesystem.
 */
import { stat } from 'node:fs/promises';
import { join } from 'node:path';

import type { Result } from '@openthrottle/openthrottle-social';
import {
  expandHomePath,
  MEDIA_MIME_TYPES,
  readMediaAssetFile,
  SOCIAL_MEDIA_DIR,
} from '@openthrottle/openthrottle-social';

/** @description A validated asset name: the spec hash and an allow-listed extension. */
export interface SocialMediaAssetName {
  readonly extension: string;
  readonly specHash: string;
}

/** @description A request's `Range` header resolved against a file's size. */
export type ByteRange =
  | { readonly end: number; readonly kind: 'range'; readonly start: number }
  | { readonly kind: 'full' }
  | { readonly kind: 'unsatisfiable' };

const SPEC_HASH_PATTERN = /^[0-9a-f]{64}$/u;
const RANGE_PATTERN = /^bytes=(\d*)-(\d*)$/u;

const isExtension = (value: string): boolean => {
  return Object.hasOwn(MEDIA_MIME_TYPES, value);
};

/** @description Where rendered assets live: `~/.openthrottle/social-media`, `~` expanded. */
export const getSocialMediaDir = (): string => {
  return expandHomePath(SOCIAL_MEDIA_DIR);
};

/**
 * @description Parse `<specHash>.<ext>`: exactly 64 lowercase hex characters, one dot and an
 * extension from a key of `MEDIA_MIME_TYPES`. Anything else is an error.
 */
export const parseSocialMediaAssetName = (
  name: string,
): Result<SocialMediaAssetName, string> => {
  const dot = name.indexOf('.');
  const specHash = dot === -1 ? name : name.slice(0, dot);
  const extension = dot === -1 ? '' : name.slice(dot + 1);

  if (!SPEC_HASH_PATTERN.test(specHash)) {
    return {
      error: 'the spec hash must be 64 lowercase hex characters',
      ok: false,
    };
  }

  if (!isExtension(extension)) {
    return { error: 'the extension must be png, jpg, jpeg or mp4', ok: false };
  }

  return { ok: true, value: { extension, specHash } };
};

/**
 * @description Resolve a `Range: bytes=a-b` header against a file of `size` bytes. A missing or
 * unparseable header (and a multi-range one) serves the whole file; a start past the end is
 * unsatisfiable.
 */
export const parseByteRange = (
  header: string | null,
  size: number,
): ByteRange => {
  const match = header === null ? null : RANGE_PATTERN.exec(header.trim());

  if (match === null) {
    return { kind: 'full' };
  }

  const [, first = '', last = ''] = match;

  if (first === '' && last === '') {
    return { kind: 'full' };
  }

  if (first === '') {
    const suffix = Number(last);

    if (suffix === 0 || size === 0) {
      return { kind: 'unsatisfiable' };
    }

    return { end: size - 1, kind: 'range', start: Math.max(size - suffix, 0) };
  }

  const start = Number(first);
  const end = last === '' ? size - 1 : Math.min(Number(last), size - 1);

  if (start >= size || start > end) {
    return { kind: 'unsatisfiable' };
  }

  return { end, kind: 'range', start };
};

/** @description Whether the asset's file is on this machine. */
export const socialMediaAssetExists = async (
  name: SocialMediaAssetName,
  dir: string = getSocialMediaDir(),
): Promise<boolean> => {
  try {
    const info = await stat(join(dir, `${name.specHash}.${name.extension}`));

    return info.isFile();
  } catch {
    return false;
  }
};

/**
 * @description The response for one asset: 400 for a bad name, 404 for a file that is not on
 * this machine, 416 for an unsatisfiable range, 206 for a satisfiable `Range` and 200 otherwise.
 * Every success advertises `Accept-Ranges` so a browser can seek a clip.
 */
export const serveSocialMediaAsset = async (options: {
  readonly dir: string | undefined;
  readonly name: string;
  readonly rangeHeader: string | null;
}): Promise<Response> => {
  const parsed = parseSocialMediaAssetName(options.name);

  if (!parsed.ok) {
    return new Response(null, { status: 400 });
  }

  const { extension, specHash } = parsed.value;
  const file = join(
    options.dir ?? getSocialMediaDir(),
    `${specHash}.${extension}`,
  );
  const read = await readMediaAssetFile(file);

  if (!read.ok) {
    return new Response(null, { status: 404 });
  }

  const bytes = read.value;

  const headers = new Headers({
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
    'Content-Type': MEDIA_MIME_TYPES[extension] ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
  });
  const range = parseByteRange(options.rangeHeader, bytes.byteLength);

  if (range.kind === 'unsatisfiable') {
    headers.set('Content-Range', `bytes */${bytes.byteLength}`);

    return new Response(null, { headers, status: 416 });
  }

  if (range.kind === 'range') {
    const slice = bytes.slice(range.start, range.end + 1);

    headers.set('Content-Length', String(slice.byteLength));
    headers.set(
      'Content-Range',
      `bytes ${range.start}-${range.end}/${bytes.byteLength}`,
    );

    return new Response(slice, { headers, status: 206 });
  }

  headers.set('Content-Length', String(bytes.byteLength));

  return new Response(bytes, { headers, status: 200 });
};
