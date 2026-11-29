import type { MediaCatalog } from '@openthrottle/openthrottle-social';

/** @description A string longer than this is written as a template literal, so Prettier never wraps it. */
const LONG_STRING = 40;

const renderString = (value: string): string => {
  if (value.length <= LONG_STRING) {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }

  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${');

  return `\`${escaped}\``;
};

const renderValue = (value: unknown): string => {
  if (typeof value === 'string') {
    return renderString(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => renderValue(item)).join(', ')}]`;
  }

  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).map(([key, item]) => {
      return `${key}: ${renderValue(item)}`;
    });

    return `{ ${entries.join(', ')} }`;
  }

  return String(value);
};

/**
 * @description The source text of `social/src/data/media-catalog.ts`, before Prettier lays it
 * out. Keys come out in the order the catalog builds them, which is alphabetical.
 */
export const renderMediaCatalogFile = (catalog: MediaCatalog): string => {
  return `/**
 * @description GENERATED — DO NOT EDIT. Regenerate with \`pnpm run social:media-catalog\`
 * (packages/openthrottle-showroom/src/scripts/media-catalog.ts).
 *
 * What a drafted \`media\` spec may name: the showroom flows that render today and the routes that
 * can be shot as a still. \`validateDrafts\` rejects anything outside it.
 */
import type { MediaCatalog } from '../types/media-catalog.ts';

/** @public */
export const MEDIA_CATALOG: MediaCatalog = ${renderValue(catalog)};
`;
};
