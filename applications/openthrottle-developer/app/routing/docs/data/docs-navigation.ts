import { buildDocsNav, flattenDocsNav } from '@openthrottle/react-router-docs';

import { docsManifest } from '~/routing/docs/data/docs-manifest';

/** @description Grouped docs navigation for the `docs` section (built from the app manifest). */
export const docsNav = buildDocsNav(docsManifest, 'docs');

/** @description Flattened prev/next ordering derived from {@link docsNav}. */
export const docsSequence = flattenDocsNav(docsNav);

/** @description Docs entries keyed by their `/docs/...` path, for slug lookups. */
export const docsBySlug = new Map(
  docsManifest
    .filter((entry) => entry.section === 'docs')
    .map((entry) => [entry.path, entry]),
);

/** @description The docs landing/index entry (`/docs`), when present in the manifest. */
export const indexEntry = docsManifest.find((entry) => entry.path === '/docs');
