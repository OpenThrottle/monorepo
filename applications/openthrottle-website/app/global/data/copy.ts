/**
 * Copy and links shared across route areas. Components under `app/global/`
 * stay presentational and read their strings from here.
 */

import {
  OPENTHROTTLE_GITHUB_URL,
  OPENTHROTTLE_GITHUB_URL_MONOREPO,
} from '@openthrottle/react-router-utils';

/**
 * @description The wordmark is two-tone: `first` in the text colour, `second`
 * in brand blue. `label` names the mark when it stands alone.
 */
export const BRAND_LOGO = {
  first: 'Open',
  label: 'OpenThrottle',
  second: 'Throttle',
} as const;

export type BrandLogoKey = keyof typeof BRAND_LOGO;
export type BrandLogoValue = (typeof BRAND_LOGO)[BrandLogoKey];

export const GLOBAL_FOOTER = {
  blogLink: { href: '/blog', label: 'Blog' },
  docsLink: {
    href: `${OPENTHROTTLE_GITHUB_URL_MONOREPO}/tree/main/docs`,
    label: 'Docs',
  },
  githubLink: { href: OPENTHROTTLE_GITHUB_URL, label: 'GitHub' },
  homeLabel: 'OpenThrottle home',
  navAriaLabel: 'Footer',
  openSource: 'Open source',
  /**
   * @description The public GitHub Sponsors page for the OpenThrottle org — the
   * org is the enrolled sponsee, not an individual — so it resolves for
   * logged-out visitors. `FUNDING.md` says what the tiers actually cover.
   */
  sponsorLink: {
    href: `https://github.com/sponsors/OpenThrottle`,
    label: `Sponsor`,
    prompt: `Hosting and CI come out of pocket.`,
  },
  versionLabel: 'Version',
} as const;
