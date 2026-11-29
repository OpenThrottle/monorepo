import type { MediaCatalog } from '../types/media-catalog.ts';
import type { MediaSpec } from '../types/social-post.ts';

const HINT = 'pick from the media catalog (pnpm run social:media-catalog)';

const checkBeat = (
  catalog: MediaCatalog,
  flowId: string,
  field: string,
  beat: number,
): string | undefined => {
  const flow = catalog.flows.find((candidate) => candidate.id === flowId);

  if (flow === undefined) {
    return `flowId "${flowId}" is not in the media catalog; ${HINT}`;
  }

  if (beat >= flow.beats.length) {
    return `${field} ${beat} is outside flow "${flowId}", which has beats 0 to ${flow.beats.length - 1}; ${HINT}`;
  }

  return undefined;
};

/**
 * @description Check a media spec names only what the catalog lists: a known flow with the beats
 * in range, or a known surface in a demo state it can be shot in. `undefined` when it does, else
 * the message that says what to fix. A `manual` spec is not a catalog target and passes.
 * @public
 */
export const checkMediaAgainstCatalog = (
  spec: MediaSpec | undefined,
  catalog: MediaCatalog,
): string | undefined => {
  if (spec === undefined || spec.kind === 'manual') {
    return undefined;
  }

  if (spec.kind === 'clip') {
    return (
      checkBeat(catalog, spec.flowId, 'fromBeat', spec.fromBeat) ??
      checkBeat(catalog, spec.flowId, 'toBeat', spec.toBeat)
    );
  }

  const { capture } = spec;

  if (capture.kind === 'flow') {
    return checkBeat(catalog, capture.flowId, 'beat', capture.beat);
  }

  const surface = catalog.surfaces.find((candidate) => {
    return candidate.path === capture.path;
  });

  if (surface === undefined) {
    return `surface path "${capture.path}" is not in the media catalog; ${HINT}`;
  }

  if (!surface.demoStates.includes(capture.demoState)) {
    return `demoState "${capture.demoState}" is not in the media catalog for "${capture.path}"; ${HINT}`;
  }

  return undefined;
};
