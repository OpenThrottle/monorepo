import { toErrorMessage } from '@openthrottle/nodejs-utils';
import type {
  ConventionReviewer,
  ReviewPassResult,
} from '@openthrottle/openthrottle-agentic-loop';
import {
  buildReviewPrompt,
  clearReviewResultFile,
  createAnsiStripStream,
  createBatchedChunkSink,
  readReviewResultFile,
  REVIEW_PASS_TIMEOUT_MS,
  SINK_MAX_BYTES,
  SINK_MAX_MS,
  splitToolRuns,
  systemScheduleClock,
  tailForRetry,
} from '@openthrottle/openthrottle-agentic-loop';
import { buildRunIdentityEnv } from '@openthrottle/openthrottle-agentic-utils';

import type { OtLoopReviewRunnerOptions } from './ot-loop.types.ts';

const ERROR_SENTINEL = '<promise>ERROR</promise>';

/**
 * @description The OT Loop `ConventionReviewer` (docs/workflows/ot-loop-job.md § 13): one
 * `runDriverAsync` invocation per pass, in the run's worktree, with the same env, hook payloads and
 * repo posture as a worker attempt but no task id. The pass times out after the lower of 15 minutes
 * and the run's iteration timeout. Output streams to plan output with no task id. Classification
 * is the worker's: aborted first, then a usage limit, then the error sentinel or a non-zero exit,
 * and only then the review file, which is cleared before and after the pass.
 */
export const createOtLoopReviewRunner = (
  options: OtLoopReviewRunnerOptions,
): ConventionReviewer => {
  const { cwd, driver, effort, env, output, planId, planRunId } = options;
  const { pluginDirs, repoAgentConfig, runDriver } = options;
  const hasRunTimeout = options.timeoutMs !== undefined;
  const timeoutMs = hasRunTimeout
    ? Math.min(REVIEW_PASS_TIMEOUT_MS, options.timeoutMs ?? 0)
    : REVIEW_PASS_TIMEOUT_MS;

  return {
    review: async (input): Promise<ReviewPassResult> => {
      const { mergeBase, model, pass, signal, skillPath } = input;
      let exitCode: number | null | undefined;
      let usageLimited = false;

      await clearReviewResultFile(cwd);

      const sink = createBatchedChunkSink(
        (text) => {
          splitToolRuns(text).forEach((run) => {
            output.write({
              attempt: undefined,
              kind: run.kind,
              taskId: undefined,
              text: run.text,
            });
          });
        },
        { maxBytes: SINK_MAX_BYTES, maxMs: SINK_MAX_MS },
        systemScheduleClock,
      );
      const clean = createAnsiStripStream((cleanText) => {
        sink.push(cleanText);
      });
      const flushOutput = (): void => {
        clean.flush();
        sink.flush();
      };
      let text: string;

      try {
        text = await runDriver(
          driver,
          {
            cwd,
            effort,
            env: {
              ...env,
              ...buildRunIdentityEnv({ planId, planRunId, taskId: undefined }),
            },
            iteration: pass,
            ...(model !== undefined ? { model } : {}),
            onChunk: (chunk) => {
              clean.push(chunk.data);
            },
            pluginDirs,
            prompt: buildReviewPrompt({ mergeBase, skillPath }),
            repoAgentConfig,
            signal,
            timeoutMs,
          },
          {
            onExit: (code) => {
              exitCode = code;
            },
            onUsageLimit: (usageLimit) => {
              usageLimited = true;
              options.onUsageLimit(usageLimit);
            },
          },
        );
      } catch (error) {
        flushOutput();
        await output.settled();
        await clearReviewResultFile(cwd);

        if (signal.aborted) {
          return { kind: 'aborted' };
        }

        return { kind: 'error', message: toErrorMessage(error) };
      }

      flushOutput();
      await output.settled();

      if (signal.aborted) {
        await clearReviewResultFile(cwd);

        return { kind: 'aborted' };
      }

      if (usageLimited) {
        await clearReviewResultFile(cwd);

        return { kind: 'usage_limited' };
      }

      if (text.includes(ERROR_SENTINEL)) {
        await clearReviewResultFile(cwd);

        return { kind: 'error', message: tailForRetry(text) };
      }

      if (exitCode !== undefined && exitCode !== 0) {
        await clearReviewResultFile(cwd);

        return {
          kind: 'error',
          message: `agent CLI exited with code ${exitCode}\n${tailForRetry(text)}`,
        };
      }

      // Reads, parses and deletes the file.
      return readReviewResultFile(cwd);
    },
  };
};
