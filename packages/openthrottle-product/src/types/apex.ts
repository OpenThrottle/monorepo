/**
 * @description Types for the Apex data the org profile is built from. Separate
 * from the positioning canon and feature registry, which describe the monorepo.
 */

/**
 * @description A titled piece of Apex copy: a feature card or an upcoming item.
 * @public
 */
export interface ApexCard {
  readonly body: string;
  readonly title: string;
}

/**
 * @description The Apex links, derived from the repository URL.
 * @public
 */
export interface ApexLinks {
  readonly releasesUrl: string;
  readonly repositoryUrl: string;
}

/**
 * @description Everything the org profile says about Apex.
 * @public
 */
export interface ApexProfile {
  /** Display names of the agent CLIs the website names. */
  readonly agents: readonly string[];
  readonly features: readonly ApexCard[];
  readonly installCommand: string;
  readonly lede: string;
  readonly license: string;
  readonly name: string;
  readonly requirements: string;
  readonly stage: string;
  readonly tagline: string;
  /** Not yet available; never list these as features. */
  readonly upcoming: readonly ApexCard[];
}
