/**
 * @description The shape of the media catalog: what a drafted `media` spec may name.
 *
 * The catalog is generated from the showroom registry by `pnpm run social:media-catalog` and
 * committed as `../data/media-catalog.ts`. It lives here, not in showroom, because showroom
 * depends on this package and this package must never import it.
 */

/** @description One beat of a flow: the picture a still or clip can start or stop at. */
export interface MediaCatalogBeat {
  /** @description What happens on screen, as the episode script states it. */
  readonly action: string;
  /** @description The zero-based index `beat`, `fromBeat` and `toBeat` use. */
  readonly index: number;
  /** @description The beat's label in the flow. */
  readonly name: string;
}

/** @description A recordable showroom flow. */
export interface MediaCatalogFlow {
  readonly beats: ReadonlyArray<MediaCatalogBeat>;
  readonly id: string;
  /**
   * @description True when the flow needs a live run held open while it records. The stack's
   * heartbeat does that, so it still renders.
   */
  readonly liveRun: boolean;
  readonly title: string;
}

/** @description A route that can be photographed as a still. */
export interface MediaCatalogSurface {
  readonly demoStates: ReadonlyArray<string>;
  readonly path: string;
}

/**
 * @description Everything a draft's media spec may name.
 * @public
 */
export interface MediaCatalog {
  readonly flows: ReadonlyArray<MediaCatalogFlow>;
  readonly surfaces: ReadonlyArray<MediaCatalogSurface>;
}
