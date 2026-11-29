/**
 * @description Scheduled X posting for @openthrottleai from a rolling
 * OpenThrottle "social" plan: the tweet-task contract, its parser, and the
 * scripts the scheduled jobs run.
 */

export type { ExitCodesValue } from './config/exit-codes.ts';
export { EXIT_CODES } from './config/exit-codes.ts';
export {
  CLIP_MAX_SECONDS,
  CLIP_MIN_SECONDS,
  MEDIA_MIME_TYPES,
  MEDIA_VIEWPORT_HEIGHT,
  MEDIA_VIEWPORT_WIDTH,
  SOCIAL_MEDIA_DIR,
  SOCIAL_POST_TIME_ZONE,
} from './config/social-post.ts';
export { MEDIA_CATALOG } from './data/media-catalog.ts';
export type {
  MediaCatalog,
  MediaCatalogBeat,
  MediaCatalogFlow,
  MediaCatalogSurface,
} from './types/media-catalog.ts';
export type {
  CaptureSpec,
  ClipCaptureSpec,
  ClipMediaSpec,
  FlowStillCapture,
  ManualMediaSpec,
  MediaAsset,
  MediaScan,
  MediaSpec,
  Result,
  ScreenshotCaptureSpec,
  ScreenshotMediaSpec,
  SocialPost,
  SocialPostKind,
  SocialPostMetrics,
  SocialPostParseError,
  StillCapture,
  SurfaceStillCapture,
  UploadedMedia,
} from './types/social-post.ts';
export { addDaysToDate } from './utils/addDaysToDate.ts';
export type {
  MediaBlockReason,
  MediaCheckFailure,
  PostableMedia,
} from './utils/checkMediaAsset.ts';
export { checkMediaAsset } from './utils/checkMediaAsset.ts';
export type { XAuthorizationError } from './utils/completeXAuthorization.ts';
export { computeMediaSpecHash } from './utils/computeMediaSpecHash.ts';
export type { OtClient, OtTask, OtTaskUpdate } from './utils/createOtClient.ts';
export { createOtClient } from './utils/createOtClient.ts';
export type {
  XTokenClient,
  XTokenClientError,
} from './utils/createXTokenClient.ts';
export { createXTokenClient } from './utils/createXTokenClient.ts';
export { getDateInTimeZone } from './utils/getDateInTimeZone.ts';
export { getMediaSpecHashInput } from './utils/getMediaSpecHashInput.ts';
export { getWeightedTweetLength } from './utils/getWeightedTweetLength.ts';
export type { SocialConfig } from './utils/loadSocialConfig.ts';
export { loadSocialConfig } from './utils/loadSocialConfig.ts';
export {
  expandHomePath,
  readMediaAssetFile,
} from './utils/media-asset-file.ts';
export type { MediaShapeError } from './utils/parse-media.ts';
export { parseCaptureSpec } from './utils/parse-media.ts';
export {
  parseSocialPost,
  parseSocialPostValue,
  serializeSocialPost,
} from './utils/parseSocialPost.ts';
export { readFlag } from './utils/readFlag.ts';
export { redactSecrets } from './utils/redactSecrets.ts';
export type { GitRunner } from './utils/runGit.ts';
export { runGit } from './utils/runGit.ts';
export { getUserEnvPath } from './utils/user-env-file.ts';
export type { XOAuthError } from './utils/x-oauth.ts';
