import { isRecord } from '@openthrottle/nodejs-utils';

import type { CaptureSpec, MediaSpec } from '../types/social-post.ts';

const canonicalize = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }

  if (isRecord(value)) {
    const sorted: Record<string, unknown> = {};

    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) {
        sorted[key] = canonicalize(value[key]);
      }
    }

    return sorted;
  }

  return value;
};

/**
 * @description The canonical JSON of a spec (a media spec, or a capture spec without its post fields): keys sorted, `undefined` dropped, so equal specs give
 * equal strings. Hash it (with the app and showroom tree hashes, elsewhere) to get the spec hash.
 * @public
 */
export const getMediaSpecHashInput = (
  spec: CaptureSpec | MediaSpec,
): string => {
  return JSON.stringify(canonicalize(spec));
};
