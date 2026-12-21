import type { ApexLinks } from '../types/apex';

/**
 * @description The Apex links for the org profile. The caller passes
 * `OPENTHROTTLE_GITHUB_URL_APEX` from `@openthrottle/react-router-utils`.
 * Downloads go to the latest release, never to a named disk image.
 * @public
 */
export const getApexLinks = (repositoryUrl: string): ApexLinks => {
  return {
    releasesUrl: `${repositoryUrl}/releases/latest`,
    repositoryUrl,
  };
};
