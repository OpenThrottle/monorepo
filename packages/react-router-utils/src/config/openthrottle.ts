export const OPENTHROTTLE_AUTHOR = `Matthew Scholta`;
export const OPENTHROTTLE_BUCKET = `https://storage.googleapis.com/monorepo-production-assets/OpenThrottle`;
export const OPENTHROTTLE_CONTACT_EMAIL = `openthrottle.ai@gmail.com`;
export const OPENTHROTTLE_CONTACT_PORTFOLIO = `https://mattscholta.com`;
export const OPENTHROTTLE_CONTACT_PORTFOLIO_REF = `https://mattscholta.com?ref=openthrottle-developer`;

export const OPENTHROTTLE_DOCKER_URL = `https://hub.docker.com/repositories/openthrottle`;
export const OPENTHROTTLE_GITHUB_URL = `https://github.com/OpenThrottle`;
/**
 * @description The canonical repository, `OpenThrottle/monorepo`, as an
 * `owner/name` slug (for the GitHub API, star counts) and as a URL. Every repo
 * link and star count goes through these two constants.
 * @public
 */
export const OPENTHROTTLE_GITHUB_URL_MONOREPO = `${OPENTHROTTLE_GITHUB_URL}/monorepo`;
export const OPENTHROTTLE_GITHUB_REPOSITORY = new URL(
  OPENTHROTTLE_GITHUB_URL_MONOREPO,
).pathname.slice(1);
/**
 * @description The Apex (native Mac app) repository, `OpenThrottle/apex`.
 * @public
 */
export const OPENTHROTTLE_GITHUB_URL_APEX = `${OPENTHROTTLE_GITHUB_URL}/apex`;
export const OPENTHROTTLE_GITHUB_URL_DISCUSSIONS = `https://github.com/orgs/OpenThrottle/discussions`;
export const OPENTHROTTLE_GITHUB_URL_TEAM = `https://github.com/orgs/OpenThrottle/people`;

/** @public The public marketing site. */
export const OPENTHROTTLE_WEBSITE_URL = `https://openthrottle.ai`;

/**
 * @description Shared Legal / Privacy / Terms site-posture paragraph
 * (commercial product; as-is / no SLA).
 *
 * @public
 */
export const OPENTHROTTLE_LEGAL_NAME = `OpenThrottle`;
export const OPENTHROTTLE_LEGAL_NOTICE = `${OPENTHROTTLE_LEGAL_NAME} is a commercial product and related online services operated by Matthew Scholta. Except where a separate written agreement says otherwise, it is provided as-is, without a service-level agreement, uptime guarantee, or commitment to maintain any particular feature.`;
export const OPENTHROTTLE_META_DESCRIPTION = `${OPENTHROTTLE_LEGAL_NAME} is an open-source, AI-backed toolkit for planning and shipping software — plans, tasks, agentic workflows, and semantic search, right in your IDE.`;
