/**
 * @description The routes of the developer app worth photographing as a still in the `seeded`
 * demo state. A curated list, not a route scan: the media catalog generator drops any of these
 * that sit under the auth middleware's beta-gated prefixes, because a gated route redirects to
 * `/dashboard` in the recording build. `/search` is left out: with no query it is an empty page.
 */
export const MEDIA_SURFACE_CANDIDATES: ReadonlyArray<string> = [
  '/dashboard',
  '/plans',
  '/queues',
  '/rules',
  '/schedule',
  '/skills',
  '/usage',
];
