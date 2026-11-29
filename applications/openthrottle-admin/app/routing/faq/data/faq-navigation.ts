import type { DocEntry } from '@openthrottle/react-router-docs';

import { docsManifest } from '~/routing/docs/data/docs-manifest';

/** @description Manifest entries in the `faq` section. */
export const faqEntries: readonly DocEntry[] = docsManifest.filter(
  (entry) => entry.section === 'faq',
);
