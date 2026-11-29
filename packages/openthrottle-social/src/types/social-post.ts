/**
 * @description The contract between a tweet task in the social plan and the
 * scripts that post it.
 *
 * A tweet is one OpenThrottle task. Its `requirementsJson` holds a one-element
 * array whose only item is a {@link SocialPost}. The server stores
 * `requirements` as a JSON array, so the payload is wrapped rather than
 * stored bare. The posting date lives in the payload (`postOn`), because tasks
 * have no date field, and `sortOrder` follows day order.
 *
 * The task's status is the approval gate:
 *
 * - `BACKLOG`: drafted, not yet approved. The weekly refill job only ever
 *   creates these.
 * - `PENDING`: approved by a human. Nothing else moves a task here.
 * - `IN_PROGRESS`: being posted. `postedTweetIds` records each tweet as it
 *   lands, so a re-run resumes instead of posting twice.
 * - `COMPLETED`: posted. The summary holds the tweet ids and URL.
 * - `SKIPPED`: killed by a human.
 * - `BLOCKED`: the post failed. The summary says why.
 *
 * The poster only sends a `PENDING` task whose `postOn` is today in
 * America/Los_Angeles.
 */

/** @description Engagement read back from X a day after posting. */
export interface SocialPostMetrics {
  readonly bookmarkCount: number;
  readonly impressionCount: number;
  readonly likeCount: number;
  readonly quoteCount: number;
  /** @description ISO timestamp of the read. */
  readonly recordedAt: string;
  readonly replyCount: number;
  readonly retweetCount: number;
}

/** @description Fields every renderable media spec carries. The viewport is fixed at 1280x720. */
export interface MediaSpecBase {
  /** @description Alt text, required, 1000 characters or less. */
  readonly alt: string;
  /** @description The tweet it attaches to: 0 for single and poll posts, below `tweets.length` for a thread. */
  readonly tweetIndex: number;
}

/**
 * @description A still of one beat of a registered showroom flow.
 * @public
 */
export interface FlowStillCapture {
  readonly beat: number;
  /** @description A showroom flow id; validated against the catalog elsewhere. */
  readonly flowId: string;
  readonly kind: 'flow';
}

/**
 * @description A plain screenshot of a route in a named demo state.
 * @public
 */
export interface SurfaceStillCapture {
  readonly demoState: string;
  readonly kind: 'surface';
  /** @description A route path, starting with `/`. */
  readonly path: string;
}

/**
 * @description What a screenshot photographs.
 * @public
 */
export type StillCapture = FlowStillCapture | SurfaceStillCapture;

/**
 * @description What to photograph, without the post fields: the part a renderer needs. A media
 * spec is this plus `alt` and `tweetIndex`.
 * @public
 */
export interface ScreenshotCaptureSpec {
  readonly capture: StillCapture;
  readonly kind: 'screenshot';
}

/**
 * @description What to record, without the post fields: a beat range of a flow, 5 to 30 seconds.
 * @public
 */
export interface ClipCaptureSpec {
  readonly flowId: string;
  /** @description First beat, inclusive. */
  readonly fromBeat: number;
  readonly kind: 'clip';
  /** @description The cap the capture is trimmed to, 5 to 30; 30 when not given. */
  readonly maxSeconds: number;
  /** @description Last beat, inclusive. */
  readonly toBeat: number;
}

/**
 * @description Anything a renderer can capture.
 * @public
 */
export type CaptureSpec = ClipCaptureSpec | ScreenshotCaptureSpec;

/**
 * @description A rendered still image.
 * @public
 */
export interface ScreenshotMediaSpec
  extends MediaSpecBase, ScreenshotCaptureSpec {}

/**
 * @description A rendered clip of a beat range of a flow, 5 to 30 seconds.
 * @public
 */
export interface ClipMediaSpec extends MediaSpecBase, ClipCaptureSpec {}

/**
 * @description Media a person attaches by hand, or the legacy free-text form.
 * @public
 */
export interface ManualMediaSpec {
  readonly kind: 'manual';
  readonly note: string;
}

/**
 * @description What media to capture for a post.
 * @public
 */
export type MediaSpec = ClipMediaSpec | ManualMediaSpec | ScreenshotMediaSpec;

/**
 * @description The leak-scan verdict on a rendered asset.
 * @public
 */
export interface MediaScan {
  readonly errors: number;
  readonly ok: boolean;
  readonly warnings: number;
}

/**
 * @description What rendering wrote for a spec, at
 * `~/.openthrottle/social-media/<specHash>.{png,mp4}`.
 * @public
 */
export interface MediaAsset {
  /** @description Seconds; set for a clip, `undefined` for a still. */
  readonly durationSeconds: number | undefined;
  readonly height: number;
  readonly path: string;
  /** @description ISO timestamp. */
  readonly renderedAt: string;
  readonly scan: MediaScan;
  readonly sha256: string;
  /** @description The hash of the spec it was made from. */
  readonly specHash: string;
  readonly width: number;
}

/**
 * @description What posting wrote after uploading to X.
 * @public
 */
export interface UploadedMedia {
  /** @description ISO timestamp after which the id no longer attaches. */
  readonly expiresAt: string;
  readonly mediaId: string;
  /** @description A re-render changes this, which invalidates the upload. */
  readonly specHash: string;
}

/** @description The fields every kind of post carries. */
export interface SocialPostBase {
  /** @description Posted as a reply to the last tweet, usually to hold a link. */
  readonly firstReply: string | undefined;
  /**
   * @description What to render and attach. v2 attaches one item per post.
   * The poster still leaves a task with media for a human, whatever the kind.
   */
  readonly media: MediaSpec | undefined;
  /** @description Written by rendering; `undefined` until then. */
  readonly mediaAsset: MediaAsset | undefined;
  /** @description Written by the metrics step; `undefined` until then. */
  readonly metrics: SocialPostMetrics | undefined;
  /** @description `YYYY-MM-DD`, read in America/Los_Angeles. */
  readonly postOn: string;
  /**
   * @description Ids of the tweets already posted, in posting order: the
   * thread's tweets, then the first reply. Empty until posting starts.
   */
  readonly postedTweetIds: ReadonlyArray<string>;
  /** @description Written by posting, for idempotency; `undefined` until then. */
  readonly uploadedMedia: UploadedMedia | undefined;
}

/** @description One tweet. */
export interface SingleSocialPost extends SocialPostBase {
  readonly kind: 'single';
  readonly text: string;
}

/** @description Two or more tweets, each a reply to the one before. */
export interface ThreadSocialPost extends SocialPostBase {
  readonly kind: 'thread';
  readonly tweets: ReadonlyArray<string>;
}

/** @description A tweet with a poll attached. */
export interface PollSocialPost extends SocialPostBase {
  readonly durationMinutes: number;
  readonly kind: 'poll';
  readonly options: ReadonlyArray<string>;
  readonly text: string;
}

/**
 * @description A tweet task's payload.
 * @public
 */
export type SocialPost = PollSocialPost | SingleSocialPost | ThreadSocialPost;

/**
 * @description Which kind of post a payload is.
 * @public
 */
export type SocialPostKind = SocialPost['kind'];

/** @description Where in a post a tweet that is too long sits. */
export type SocialPostTextField = 'firstReply' | 'text' | 'tweets';

/**
 * @description Why a payload failed to parse.
 * @public
 */
export type SocialPostParseError =
  | {
      readonly kind: 'invalid-json';
      readonly message: string;
    }
  | {
      readonly kind: 'invalid-shape';
      readonly message: string;
      readonly path: string;
    }
  | {
      readonly field: SocialPostTextField;
      /** @description Index within `tweets`; always 0 for `text` and `firstReply`. */
      readonly index: number;
      readonly kind: 'too-long';
      readonly length: number;
      readonly max: number;
    };

/**
 * @description Success or failure, without throwing.
 * @public
 */
export type Result<TValue, TError> =
  | { readonly error: TError; readonly ok: false }
  | { readonly ok: true; readonly value: TValue };
