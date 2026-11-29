import { createHash } from 'node:crypto';

import type {
  ClipMediaSpec,
  ExitCodesValue,
  MediaAsset,
  OtClient,
  OtTask,
  Result,
  ScreenshotMediaSpec,
  SocialPost,
} from '@openthrottle/openthrottle-social';
import {
  addDaysToDate,
  EXIT_CODES,
  getDateInTimeZone,
  parseSocialPost,
  serializeSocialPost,
  SOCIAL_POST_TIME_ZONE,
} from '@openthrottle/openthrottle-social';

import type {
  TakeAsset,
  TakeError,
  TakeResult,
  TakeSpec,
} from './take-types.ts';
import { toTakeSpec } from './toTakeSpec.ts';

type RenderableSpec = ClipMediaSpec | ScreenshotMediaSpec;

/** @description A running demo stack, as the renderer needs it. */
export interface RenderStack {
  readonly baseUrl: string;
  readonly liveRunEnv: Readonly<Record<string, string>>;
  readonly stop: () => Promise<void>;
}

/** @description What {@link runMediaRender} needs; every side effect is injected. */
export interface RunMediaRenderOptions {
  /** @description Renders one take into `outDir` as `<fileStem>.<ext>`. */
  readonly capture: (
    spec: TakeSpec,
    options: {
      readonly baseUrl: string;
      readonly fileStem: string;
      readonly liveRunEnv: Readonly<Record<string, string>>;
      readonly outDir: string;
    },
  ) => Promise<TakeResult<TakeAsset>>;
  /** @description The spec hash a render of this spec would have now. */
  readonly computeSpecHash: (
    spec: RenderableSpec,
  ) => Promise<Result<string, string>>;
  /** @description How far ahead of today, inclusive, to render for. */
  readonly days: number;
  /** @description How a stored `mediaAsset.path` is written, e.g. `~/.openthrottle/social-media`. */
  readonly displayDir: string;
  readonly dryRun: boolean;
  readonly now: () => Date;
  readonly ot: OtClient;
  /** @description Where assets are written: absolute, `<specHash>.<ext>` inside. */
  readonly outDir: string;
  readonly planId: string;
  /** @description Reads a rendered asset; an error means missing or unreadable. */
  readonly readFile: (
    path: string,
  ) => Promise<Result<Uint8Array<ArrayBuffer>, string>>;
  readonly redact: (text: string) => string;
  /** @description One line of the job log. */
  readonly say: (line: string) => void;
  /** @description Reseeds, builds and serves the demo app. Called only when something renders. */
  readonly startStack: () => Promise<Result<RenderStack, string>>;
}

/** @description How the run ended. */
export interface RunMediaRenderResult {
  readonly exitCode: ExitCodesValue;
}

interface RenderJob {
  readonly hash: string;
  readonly post: SocialPost;
  readonly reason: string;
  readonly spec: RenderableSpec;
  readonly task: OtTask;
}

const labelOf = (task: OtTask): string => {
  return `"${task.title}" (${task.id})`;
};

/** @description Why the task's recorded asset is not current, or `undefined` when it is. */
const findStaleness = async (
  post: SocialPost,
  hash: string,
  readFile: RunMediaRenderOptions['readFile'],
): Promise<string | undefined> => {
  const { mediaAsset: asset } = post;

  if (asset === undefined) {
    return 'no asset yet';
  }

  if (asset.specHash !== hash) {
    return `spec hash changed (${asset.specHash.slice(0, 12)} to ${hash.slice(0, 12)})`;
  }

  if (!asset.scan.ok) {
    return 'the recorded leak scan failed';
  }

  const file = await readFile(asset.path);

  if (!file.ok) {
    return `file missing: ${file.error}`;
  }

  const sha256 = createHash('sha256').update(file.value).digest('hex');

  return sha256 === asset.sha256
    ? undefined
    : `file changed on disk (sha256 ${sha256.slice(0, 12)}, recorded ${asset.sha256.slice(0, 12)})`;
};

const describeTakeError = (error: TakeError): string => {
  return `${error.kind}: ${error.message}`;
};

const byOrder = (a: OtTask, b: OtTask): number => {
  return a.sortOrder - b.sortOrder;
};

/**
 * @description Render the media of upcoming posts. For each `BACKLOG` or `PENDING` task dated
 * today through today + `days` (America/Los_Angeles) whose spec is a `screenshot` or `clip`, it
 * renders the asset through the showroom unless the task already has a current one: a
 * `mediaAsset` whose spec hash is the current hash and whose file exists with the recorded
 * sha256. The asset is stored as `<outDir>/<specHash>.<ext>` and described on the task's payload;
 * the task's status is never touched.
 *
 * A render or leak-scan failure writes a task-scoped plan-output note, writes no `mediaAsset`, and
 * ends the run with exit 1; the task waits for a human. A stale asset on a `PENDING` task also
 * gets a note saying it was re-rendered and needs review. The demo stack is started only when
 * something needs rendering, never on a dry run, and is always stopped.
 *
 * Exit 0: everything current or rendered (or nothing to do). Exit 1: a render, scan, hash or write
 * failed, or OpenThrottle or the stack was unreachable.
 * @public
 */
export const runMediaRender = async (
  options: RunMediaRenderOptions,
): Promise<RunMediaRenderResult> => {
  const { ot, planId } = options;
  const say = (line: string): void => {
    options.say(options.redact(line));
  };
  const note = async (task: OtTask, text: string): Promise<void> => {
    if (options.dryRun) {
      return;
    }

    const written = await ot.appendOutput({
      content: options.redact(text),
      planId,
      taskId: task.id,
    });

    if (!written.ok) {
      say(
        `media-render: could not write the note on ${labelOf(task)}: ${written.error}`,
      );
    }
  };
  const today = getDateInTimeZone(options.now(), SOCIAL_POST_TIME_ZONE);
  const lastDay = addDaysToDate(today, options.days);
  const listed = await ot.listTasks(planId);

  if (!listed.ok) {
    say(`media-render: could not list the plan's tasks: ${listed.error}`);

    return { exitCode: EXIT_CODES.failed };
  }

  let exitCode: RunMediaRenderResult['exitCode'] = EXIT_CODES.ok;
  const jobs: RenderJob[] = [];

  for (const task of [...listed.value].sort(byOrder)) {
    if (task.status !== 'BACKLOG' && task.status !== 'PENDING') {
      continue;
    }

    const parsed = parseSocialPost(task.requirementsJson);

    if (!parsed.ok) {
      say(
        `media-render: ignoring ${labelOf(task)}: its payload does not parse: ${JSON.stringify(parsed.error)}`,
      );
      continue;
    }

    const post = parsed.value;
    const { media } = post;

    if (post.postOn < today || post.postOn > lastDay || media === undefined) {
      continue;
    }

    if (media.kind === 'manual') {
      say(
        `media-render: manual ${labelOf(task)} (${post.postOn}): ${media.note}`,
      );
      continue;
    }

    // Sequential: hashing reads git, and the log reads in task order.
    // eslint-disable-next-line no-await-in-loop -- see above
    const hash = await options.computeSpecHash(media);

    if (!hash.ok) {
      say(`media-render: failed(spec hash) ${labelOf(task)}: ${hash.error}`);
      // eslint-disable-next-line no-await-in-loop -- see above
      await note(
        task,
        `media-render: could not compute the spec hash for "${task.title}": ${hash.error}`,
      );
      exitCode = EXIT_CODES.failed;
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- see above
    const reason = await findStaleness(post, hash.value, options.readFile);

    if (reason === undefined) {
      say(
        `media-render: skipped-current ${labelOf(task)} (${post.postOn}): ${post.mediaAsset?.path ?? ''}`,
      );
      continue;
    }

    jobs.push({ hash: hash.value, post, reason, spec: media, task });
  }

  if (jobs.length === 0) {
    return { exitCode };
  }

  if (options.dryRun) {
    jobs.forEach(({ post, reason, task }) => {
      say(
        `media-render: DRY RUN would render ${labelOf(task)} (${post.postOn}, ${post.mediaAsset === undefined ? 'new' : 'stale'}): ${reason}`,
      );
    });

    return { exitCode };
  }

  const stack = await options.startStack();

  if (!stack.ok) {
    say(`media-render: could not start the demo stack: ${stack.error}`);

    return { exitCode: EXIT_CODES.failed };
  }

  try {
    for (const job of jobs) {
      const { hash, post, reason, spec, task } = job;
      const label = labelOf(task);
      // One browser at a time: renders are sequential on purpose.
      // eslint-disable-next-line no-await-in-loop -- see above
      const taken = await options.capture(toTakeSpec(spec), {
        baseUrl: stack.value.baseUrl,
        fileStem: hash,
        liveRunEnv: stack.value.liveRunEnv,
        outDir: options.outDir,
      });

      if (!taken.ok) {
        const why = describeTakeError(taken.error);

        say(`media-render: failed(${why}) ${label}`);
        // eslint-disable-next-line no-await-in-loop -- see above
        await note(
          task,
          `media-render: rendering "${task.title}" failed, left for a human: ${why}`,
        );
        exitCode = EXIT_CODES.failed;
        continue;
      }

      const { value: asset } = taken;

      if (!asset.scan.ok) {
        const why = `leak-scan-failed: ${asset.scan.errors.length} error(s)`;

        say(`media-render: failed(${why}) ${label}`);
        // eslint-disable-next-line no-await-in-loop -- see above
        await note(
          task,
          `media-render: the leak scan rejected "${task.title}", left for a human: ${why}`,
        );
        exitCode = EXIT_CODES.failed;
        continue;
      }

      const fileName = asset.path.split('/').at(-1) ?? asset.path;
      const mediaAsset: MediaAsset = {
        durationSeconds: asset.durationSeconds,
        height: asset.height,
        path: `${options.displayDir}/${fileName}`,
        renderedAt: options.now().toISOString(),
        scan: {
          errors: asset.scan.errors.length,
          ok: asset.scan.ok,
          warnings: asset.scan.warnings.length,
        },
        sha256: asset.sha256,
        specHash: hash,
        width: asset.width,
      };
      // eslint-disable-next-line no-await-in-loop -- see above
      const saved = await ot.updateTask({
        id: task.id,
        requirements: serializeSocialPost({ ...post, mediaAsset }),
        status: undefined,
        summary: undefined,
      });

      if (!saved.ok) {
        say(
          `media-render: failed(could not record the asset: ${saved.error}) ${label}; the file is at ${mediaAsset.path}`,
        );
        exitCode = EXIT_CODES.failed;
        continue;
      }

      say(
        `media-render: rendered ${label} (${post.postOn}): ${mediaAsset.path} ${mediaAsset.width}x${mediaAsset.height}, sha256 ${mediaAsset.sha256.slice(0, 12)}, scan ${mediaAsset.scan.errors} error(s) ${mediaAsset.scan.warnings} warning(s) (${reason})`,
      );

      if (task.status === 'PENDING' && post.mediaAsset !== undefined) {
        // eslint-disable-next-line no-await-in-loop -- see above
        await note(
          task,
          `media-render: re-rendered "${task.title}" (${reason}); review before it posts.`,
        );
      }
    }
  } finally {
    await stack.value.stop();
  }

  return { exitCode };
};
