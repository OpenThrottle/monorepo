import { buildFaqCategories } from '@openthrottle/react-router-docs';

import { docsManifest } from '~/routing/docs/data/docs-manifest';

/** @description Manifest entries in the `faq` section. */
export const faqEntries = docsManifest.filter(
  (entry) => entry.section === 'faq',
);

/** @description Grouped FAQ categories derived from {@link faqEntries}. */
export const faqCategories = buildFaqCategories(faqEntries);
