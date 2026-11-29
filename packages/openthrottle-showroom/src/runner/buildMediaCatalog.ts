import type { MediaCatalog } from '@openthrottle/openthrottle-social';

import { MEDIA_SURFACE_CANDIDATES } from '../data/media-surfaces.ts';
import { flowBeats, FLOWS } from '../episodes/flows.ts';
import { EPISODES } from '../episodes/registry.ts';
import { SEEDED_DEMO_STATE } from './take-plan.ts';

/**
 * @description A path is gated when it IS a prefix or sits under one, the way the auth middleware matches.
 */
const isGated = (
  path: string,
  gatedPrefixes: ReadonlyArray<string>,
): boolean => {
  return gatedPrefixes.some((prefix) => {
    return path === prefix || path.startsWith(`${prefix}/`);
  });
};

/**
 * @description The routes of `MEDIA_SURFACE_CANDIDATES` that are not beta-gated, in path order.
 */
export const getMediaSurfaces = (
  gatedPrefixes: ReadonlyArray<string>,
): MediaCatalog['surfaces'] => {
  return [...MEDIA_SURFACE_CANDIDATES]
    .filter((path) => !isGated(path, gatedPrefixes))
    .sort()
    .map((path) => ({ demoStates: [SEEDED_DEMO_STATE], path }));
};

/**
 * @description Build the media catalog from the showroom registry: every flow registered in
 * `FLOWS` whose episode has nothing in `production.blockedOn`, with its beats in recording order
 * (`flowBeats`), plus the surfaces that can be shot as a still. A beat's action is the episode
 * script's text for the beat at the same index; the episode's closing end-card beat has no flow
 * beat and is not listed.
 */
export const buildMediaCatalog = (
  gatedPrefixes: ReadonlyArray<string>,
): MediaCatalog => {
  const flows = Object.values(FLOWS)
    .flatMap((flow) => {
      const episode = EPISODES[flow.id];

      if (episode === undefined || episode.production.blockedOn.length > 0) {
        return [];
      }

      return [
        {
          beats: flowBeats(flow).map((name, index) => ({
            action: episode.beats[index]?.action ?? name,
            index,
            name,
          })),
          id: flow.id,
          liveRun: flow.liveRun !== undefined,
          title: episode.youtube.title,
        },
      ];
    })
    .sort((left, right) => left.id.localeCompare(right.id));

  return { flows, surfaces: getMediaSurfaces(gatedPrefixes) };
};
