/**
 * @description Default and shared settings for the search route and API.
 */

/** @description Default number of search chunks to request per page. */
export const DEFAULT_SEARCH_LIMIT = 10;

/** @description Options for the limit filter (results per page). */
export const SEARCH_LIMIT_OPTIONS = [10, 20, 50] as const;

/** @description Base path for the search route (used by URL utils). */
export const SEARCH_BASE_PATH = '/search';

/** @description Which corpus /search queries: OpenThrottle's knowledge (plans, tasks, docs) or a repository's code. */
export const SEARCH_SCOPE = {
  code: 'code',
  knowledge: 'knowledge',
} as const;

export type SearchScopeKey = keyof typeof SEARCH_SCOPE;
export type SearchScopeValue = (typeof SEARCH_SCOPE)[SearchScopeKey];
