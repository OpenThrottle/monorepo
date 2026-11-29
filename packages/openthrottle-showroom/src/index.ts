/**
 * @description Public entry point for the showroom package.
 *
 * The episode format and its derived values are the API; the pipeline stages are
 * CLIs invoked through their Nx targets, not imports. Consumers reach everything
 * through this file — no deep imports into `src/`.
 */

export {
  budgetWords,
  estimatedSpokenSeconds,
  sentences,
  spokenWords,
  WORDS_PER_MINUTE,
} from './episodes/derived.ts';
export { composeDescription } from './episodes/description.ts';
export {
  EPISODES,
  episodesInReleaseOrder,
  getEpisode,
  getVariant,
  resolveVariant,
} from './episodes/registry.ts';
export type {
  Beat,
  Chapter,
  EpisodeFormatsValue,
  EpisodeStatusesValue,
  NarrationCue,
  PlaylistsValue,
  ProductionMetadata,
  RecordingModesValue,
  ReleaseMetadata,
  Variant,
  VideoEpisode,
  YouTubeMetadata,
} from './episodes/types.ts';
export {
  EPISODE_FORMATS,
  EPISODE_STATUSES,
  PLAYLISTS,
  RECORDING_MODES,
} from './episodes/types.ts';
export type { CaptureTakeOptions } from './runner/captureTake.ts';
export { captureTake } from './runner/captureTake.ts';
export type {
  DemoStack,
  DemoStackError,
  StartDemoStackOptions,
} from './runner/startDemoStack.ts';
export { startDemoStack } from './runner/startDemoStack.ts';
export { hashTakeSpec, parseTakeSpec, planTake } from './runner/take-plan.ts';
export type {
  TakeAsset,
  TakeClipSpec,
  TakeError,
  TakeFlowStill,
  TakeMessageErrorKind,
  TakeResult,
  TakeScreenshotSpec,
  TakeSpec,
  TakeStillCapture,
  TakeSurfaceStill,
} from './runner/take-types.ts';
export type { TakeScan } from './scan/scanTake.ts';
