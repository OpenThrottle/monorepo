/**
 * @description GitHub REST adapters for the runner's ports: the PR reads, review posting, and the
 * two check reporters (check runs for a GitHub App token, commit statuses for any other token).
 */
import { isRecord } from '@openthrottle/nodejs-utils';

import type { CheckSourceFile } from '../types/check.ts';
import type {
  CheckConclusion,
  CheckReporter,
  ExistingReviewComment,
  PrChecksGitHub,
  PullRequestInfo,
} from '../types/ports.ts';
import { GitHubRequestError } from './GitHubRequestError.ts';

/** @public */
export interface GitHubRestOptions {
  /** Defaults to `https://api.github.com`. */
  readonly apiUrl: string | undefined;
  readonly fetch: typeof globalThis.fetch;
  readonly owner: string;
  readonly pullNumber: number;
  readonly repo: string;
  readonly token: string;
}

const SUMMARY_MAX_CHARS = 65_000;
const STATUS_DESCRIPTION_MAX_CHARS = 140;
const ANNOTATIONS_PER_REQUEST = 50;
const COMMENTS_PER_PAGE = 100;

const readString = (value: unknown, key: string): string => {
  const field = isRecord(value) ? value[key] : undefined;

  return typeof field === 'string' ? field : '';
};

const readRecord = (value: unknown, key: string): unknown => {
  return isRecord(value) ? value[key] : undefined;
};

const truncate = (text: string, max: number): string => {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
};

interface GitHubRequestInit {
  readonly accept?: string;
  readonly body?: unknown;
  readonly method?: 'GET' | 'PATCH' | 'POST';
}

const createRequester = (options: GitHubRestOptions) => {
  const apiUrl = options.apiUrl ?? 'https://api.github.com';

  const request = async (
    path: string,
    init: GitHubRequestInit = {},
  ): Promise<Response> => {
    const method = init.method ?? 'GET';
    const response = await options.fetch(`${apiUrl}${path}`, {
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      headers: {
        accept: init.accept ?? 'application/vnd.github+json',
        authorization: `Bearer ${options.token}`,
        'content-type': 'application/json',
        'user-agent': 'openthrottle-pr-checks',
        'x-github-api-version': '2022-11-28',
      },
      method,
    });

    if (!response.ok) {
      throw new GitHubRequestError(
        method,
        path,
        response.status,
        await response.text(),
      );
    }

    return response;
  };

  const json = async (
    path: string,
    init: GitHubRequestInit = {},
  ): Promise<unknown> => {
    const response = await request(path, init);
    const parsed: unknown = await response.json();

    return parsed;
  };

  return { json, request };
};

const repoPath = (options: GitHubRestOptions): string => {
  return `/repos/${encodeURIComponent(options.owner)}/${encodeURIComponent(options.repo)}`;
};

const parsePullRequest = (value: unknown): PullRequestInfo => {
  const labels = readRecord(value, 'labels');
  const number = readRecord(value, 'number');

  return {
    baseSha: readString(readRecord(value, 'base'), 'sha'),
    draft: readRecord(value, 'draft') === true,
    headSha: readString(readRecord(value, 'head'), 'sha'),
    labels: Array.isArray(labels)
      ? labels.map((label) => readString(label, 'name'))
      : [],
    number: typeof number === 'number' ? number : 0,
    state: readString(value, 'state') === 'open' ? 'open' : 'closed',
  };
};

const encodePath = (path: string): string => {
  return path.split('/').map(encodeURIComponent).join('/');
};

/**
 * @description The PR reads and review posting over the REST API.
 * @public
 */
export const createGitHubRestClient = (
  options: GitHubRestOptions,
): PrChecksGitHub => {
  const { json, request } = createRequester(options);
  const repo = repoPath(options);
  const pull = `${repo}/pulls/${options.pullNumber}`;

  const listDirectory = async (
    directory: string,
    ref: string,
  ): Promise<readonly CheckSourceFile[]> => {
    let entries: unknown;

    try {
      entries = await json(
        `${repo}/contents/${encodePath(directory)}?ref=${encodeURIComponent(ref)}`,
      );
    } catch (error) {
      if (error instanceof GitHubRequestError && error.status === 404) {
        return [];
      }
      throw error;
    }

    const files = Array.isArray(entries)
      ? entries.filter((entry) => readString(entry, 'type') === 'file')
      : [];

    return Promise.all(
      files.map(async (entry) => {
        const path = readString(entry, 'path');
        const response = await request(
          `${repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`,
          { accept: 'application/vnd.github.raw+json' },
        );

        return { content: await response.text(), path };
      }),
    );
  };

  const listCommentsFrom = async (
    page: number,
  ): Promise<readonly ExistingReviewComment[]> => {
    const items = await json(
      `${pull}/comments?per_page=${COMMENTS_PER_PAGE}&page=${page}`,
    );
    const list: readonly unknown[] = Array.isArray(items) ? items : [];
    const comments = list.map((item) => {
      return {
        body: readString(item, 'body'),
        isOutdated: readRecord(item, 'line') === null,
      };
    });

    if (comments.length < COMMENTS_PER_PAGE) {
      return comments;
    }

    return [...comments, ...(await listCommentsFrom(page + 1))];
  };

  return {
    createReview: async (input) => {
      await json(`${pull}/reviews`, {
        body: {
          body: input.body,
          comments: input.comments.map((comment) => {
            const isSingleLine = comment.startLine === null;
            const range = isSingleLine
              ? {}
              : { start_line: comment.startLine, start_side: 'RIGHT' };

            return {
              body: comment.body,
              line: comment.line,
              path: comment.path,
              side: 'RIGHT',
              ...range,
            };
          }),
          commit_id: input.commitId,
          event: 'COMMENT',
        },
        method: 'POST',
      });
    },
    getDiff: async () => {
      const response = await request(pull, {
        accept: 'application/vnd.github.diff',
      });

      return response.text();
    },
    getPullRequest: async () => {
      return parsePullRequest(await json(pull));
    },
    listCheckFiles: async ({ directories, ref }) => {
      const lists = await Promise.all(
        directories.map((directory) => listDirectory(directory, ref)),
      );

      return lists.flat();
    },
    listReviewComments: async () => {
      return listCommentsFrom(1);
    },
  };
};

/**
 * @description Reports each check as a GitHub check run with annotations. Creating a check run needs
 * a GitHub App installation token; any other token gets 403, so use the status reporter for those.
 * @public
 */
export const createCheckRunReporter = (
  options: GitHubRestOptions,
): CheckReporter => {
  const { json } = createRequester(options);
  const runs = `${repoPath(options)}/check-runs`;

  return {
    annotates: true,
    complete: async ({ conclusion, handle, output }) => {
      const annotations = output.annotations
        .slice(0, ANNOTATIONS_PER_REQUEST)
        .map((annotation) => {
          return {
            annotation_level: annotation.level,
            end_line: annotation.endLine,
            message: annotation.message,
            path: annotation.path,
            start_line: annotation.startLine,
            title: annotation.title,
          };
        });

      await json(`${runs}/${handle.id}`, {
        body: {
          completed_at: new Date().toISOString(),
          conclusion,
          output: {
            annotations,
            summary: truncate(output.summary, SUMMARY_MAX_CHARS),
            title: output.title,
          },
          status: 'completed',
        },
        method: 'PATCH',
      });
    },
    start: async ({ headSha, name, title }) => {
      const created = await json(runs, {
        body: {
          head_sha: headSha,
          name,
          output: { summary: 'The agent is reviewing the diff.', title },
          started_at: new Date().toISOString(),
          status: 'in_progress',
        },
        method: 'POST',
      });
      const id = readRecord(created, 'id');
      const url = readString(created, 'html_url');

      return { id: String(id), name, url: url === '' ? null : url };
    },
  };
};

const STATUS_STATE: Readonly<Record<CheckConclusion, 'failure' | 'success'>> = {
  failure: 'failure',
  neutral: 'success',
  skipped: 'success',
  success: 'success',
};

/**
 * @description Reports each check as a commit status, which any token with `repo:status` can
 * write. A status carries no annotations or summary, so the runner posts every finding as a review
 * comment instead. An advisory finding stays green: the description says how many there are.
 * @public
 */
export const createStatusReporter = (
  options: GitHubRestOptions,
): CheckReporter => {
  const { json } = createRequester(options);
  const statuses = `${repoPath(options)}/statuses`;

  return {
    annotates: false,
    complete: async ({ conclusion, handle, headSha, output }) => {
      const firstLine =
        output.summary.split('\n').find((line) => line.startsWith('**')) ??
        output.title;

      await json(`${statuses}/${headSha}`, {
        body: {
          context: handle.name,
          description: truncate(
            `${conclusion}: ${firstLine.replaceAll('*', '')}`,
            STATUS_DESCRIPTION_MAX_CHARS,
          ),
          state: STATUS_STATE[conclusion],
        },
        method: 'POST',
      });
    },
    start: async ({ headSha, name }) => {
      await json(`${statuses}/${headSha}`, {
        body: {
          context: name,
          description: 'The agent is reviewing the diff.',
          state: 'pending',
        },
        method: 'POST',
      });

      return { id: name, name, url: null };
    },
  };
};
