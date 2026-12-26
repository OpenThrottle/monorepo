import { describe, expect, it } from 'vitest';

import type { PrChecksGitHub, PullRequestInfo } from '../../types/ports.ts';
import { withLocalChecks } from '../dry-run.ts';

const MERGED: PullRequestInfo = {
  baseSha: 'base',
  draft: true,
  headSha: 'head',
  labels: ['bug'],
  number: 3,
  state: 'closed',
};

const github: PrChecksGitHub = {
  createReview: async () => {},
  getDiff: async () => {
    return '';
  },
  getPullRequest: async () => {
    return MERGED;
  },
  listCheckFiles: async () => {
    return [{ content: 'remote', path: '.agents/checks/remote.md' }];
  },
  listReviewComments: async () => {
    return [];
  },
};

describe('withLocalChecks', () => {
  const local = withLocalChecks(github, [
    { content: 'local', fileName: 'readonly-properties.md' },
  ]);

  it('serves the local checks instead of the base commit', async () => {
    const files = await local.listCheckFiles({
      directories: ['.agents/checks'],
      ref: 'base',
    });

    expect(files).toEqual([
      { content: 'local', path: '.agents/checks/readonly-properties.md' },
    ]);
  });

  it('presents a closed, draft, unlabelled PR as runnable', async () => {
    expect(await local.getPullRequest()).toEqual({
      ...MERGED,
      draft: false,
      labels: ['bug', 'ot-checks'],
      state: 'open',
    });
  });

  describe('when the PR already has the label', () => {
    it('does not add it twice', async () => {
      const labelled = withLocalChecks(
        {
          ...github,
          getPullRequest: async () => {
            return { ...MERGED, labels: ['ot-checks'] };
          },
        },
        [],
      );

      expect((await labelled.getPullRequest()).labels).toEqual(['ot-checks']);
    });
  });
});
