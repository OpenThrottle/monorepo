/**
 * @description Server-only: turns a social plan's task into what a reviewer sees before approving
 * it. The post is parsed with `@openthrottle/openthrottle-social`, and its media goes through the
 * poster's own gate (`checkMediaAsset`), so the page warns about exactly what the poster would
 * refuse. The page only warns; the poster stays the hard gate.
 */
import { basename, resolve, sep } from 'node:path';

import type {
  ClipMediaSpec,
  GitRunner,
  MediaSpec,
  Result,
  ScreenshotMediaSpec,
  SocialPost,
} from '@openthrottle/openthrottle-social';
import {
  checkMediaAsset,
  computeMediaSpecHash,
  expandHomePath,
  parseSocialPost,
  readMediaAssetFile,
  runGit,
} from '@openthrottle/openthrottle-social';

import type {
  PlanDetailsFragment,
  PlanTaskRowFragment,
} from '~/__generated__/graphql';
import { SOCIAL_PLAN_TAG } from '~/routing/plans/config/social-post';
import type {
  SocialMediaReview,
  SocialPostReviewData,
} from '~/routing/plans/types/social-post-review';
import {
  getSocialMediaDir,
  parseSocialMediaAssetName,
  socialMediaAssetExists,
} from '~/routing/plans/utils/social-media-asset.server';

const ASSET_ROUTE_PREFIX = '/resources/social-media/';

type RenderableSpec = ClipMediaSpec | ScreenshotMediaSpec;

/** @description What {@link buildSocialPostReview} needs; every side effect is injected. */
export interface BuildSocialPostReviewOptions {
  readonly assetExists: (name: string) => Promise<boolean>;
  readonly computeSpecHash: (
    spec: MediaSpec,
  ) => Promise<Result<string, string>>;
  readonly post: SocialPost;
  readonly readFile: (
    path: string,
  ) => Promise<Result<Uint8Array<ArrayBuffer>, string>>;
}

const getTweets = (post: SocialPost): readonly string[] => {
  return post.kind === 'thread' ? post.tweets : [post.text];
};

const isRenderable = (spec: MediaSpec): spec is RenderableSpec => {
  return spec.kind !== 'manual';
};

const reviewMedia = async (
  options: BuildSocialPostReviewOptions,
  spec: RenderableSpec,
): Promise<SocialMediaReview> => {
  const { post } = options;
  const { mediaAsset: asset } = post;
  const current = await options.computeSpecHash(spec);
  // An unknown current hash must not read as stale: judge the asset by every other check, and
  // say the freshness is unknown.
  const freshnessUnknown = !current.ok;
  const checked = await checkMediaAsset({
    computeSpecHash: () => {
      return Promise.resolve(
        current.ok ? current : { ok: true, value: asset?.specHash ?? '' },
      );
    },
    post,
    readFile: options.readFile,
    spec,
  });
  const name = asset === undefined ? undefined : basename(asset.path);
  const parsedName =
    name === undefined ? undefined : parseSocialMediaAssetName(name);
  const onThisMachine =
    name !== undefined &&
    parsedName?.ok === true &&
    (await options.assetExists(name));

  return {
    alt: spec.alt,
    blocker: checked.ok ? undefined : checked.error,
    freshnessUnknown,
    kind: 'rendered',
    mediaType: spec.kind === 'clip' ? 'video' : 'image',
    scan: asset?.scan,
    src: onThisMachine ? `${ASSET_ROUTE_PREFIX}${name}` : undefined,
    tweetIndex: spec.tweetIndex,
  };
};

/**
 * @description The review model for a parsed post: its text, `postOn` and media, with the media's
 * check against the poster's gate. A `manual` media spec carries its note and is posted by hand.
 */
export const buildSocialPostReview = async (
  options: BuildSocialPostReviewOptions,
): Promise<SocialPostReviewData> => {
  const { post } = options;
  const { media } = post;
  let review: SocialMediaReview = { kind: 'none' };

  if (media?.kind === 'manual') {
    review = { kind: 'manual', note: media.note };
  } else if (media !== undefined && isRenderable(media)) {
    review = await reviewMedia(options, media);
  }

  return {
    media: review,
    pollOptions: post.kind === 'poll' ? post.options : [],
    postOn: post.postOn,
    tweets: getTweets(post),
  };
};

/**
 * @description Read a rendered file for the hash check, but only from the social-media folder: a
 * payload's `mediaAsset.path` is data, and must not point the server at any other file.
 */
const readAssetFile = async (
  path: string,
  dir: string,
): Promise<Result<Uint8Array<ArrayBuffer>, string>> => {
  const file = resolve(expandHomePath(path));

  if (!file.startsWith(`${resolve(dir)}${sep}`)) {
    return { error: 'the path is outside the social-media folder', ok: false };
  }

  return readMediaAssetFile(file);
};

/**
 * @description The review for a task of a `social`-tagged plan, or `null` when the plan is not a
 * social plan or the task's payload is not a post. The spec hash is computed with git at the repo
 * root; if there is no checkout, the freshness is reported unknown.
 */
export const loadSocialPostReview = async (
  task: Pick<PlanTaskRowFragment, 'requirementsJson'>,
  plan: Pick<PlanDetailsFragment, 'tags'> | null,
  options: {
    readonly dir: string | undefined;
    readonly git: GitRunner | undefined;
  } = { dir: undefined, git: undefined },
): Promise<SocialPostReviewData | null> => {
  if (plan?.tags.some((tag) => tag.tag === SOCIAL_PLAN_TAG) !== true) {
    return null;
  }

  const parsed = parseSocialPost(task.requirementsJson);

  if (!parsed.ok) {
    return null;
  }

  const dir = options.dir ?? getSocialMediaDir();
  const git = options.git ?? runGit;

  return buildSocialPostReview({
    assetExists: async (name) => {
      const asset = parseSocialMediaAssetName(name);

      return asset.ok && (await socialMediaAssetExists(asset.value, dir));
    },
    computeSpecHash: async (spec) => {
      const root = await git(['rev-parse', '--show-toplevel'], process.cwd());

      if (!root.ok) {
        return root;
      }

      return computeMediaSpecHash({ git, repoRoot: root.value, spec });
    },
    post: parsed.value,
    readFile: (path) => {
      return readAssetFile(path, dir);
    },
  });
};
