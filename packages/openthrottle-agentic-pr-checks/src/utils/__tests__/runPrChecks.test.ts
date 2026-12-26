import { describe, expect, it } from 'vitest';

import type { CheckSourceFile } from '../../types/check.ts';
import type {
  CheckAgentResult,
  CheckConclusion,
  PrChecksDeps,
  PullRequestInfo,
  ReviewCommentDraft,
} from '../../types/ports.ts';
import { fingerprintMarker } from '../github-output.ts';
import { runPrChecks } from '../runPrChecks.ts';

const PR: PullRequestInfo = {
  baseSha: 'base',
  draft: false,
  headSha: 'head',
  labels: ['ot-checks'],
  number: 7,
  state: 'open',
};

const DIFF = [
  'diff --git a/src/a.ts b/src/a.ts',
  '--- a/src/a.ts',
  '+++ b/src/a.ts',
  '@@ -1,2 +1,3 @@',
  ' interface A {',
  '+  id: string;',
  ' }',
].join('\n');

const checkFile = (slug: string, extra = ''): CheckSourceFile => {
  return {
    content: `---\nname: ${slug}\ndescription: Rule ${slug}.\n${extra}---\n\nFlag it.\n`,
    path: `.agents/checks/${slug}.md`,
  };
};

const verdict = (json: object): string => {
  return `Done.\n\`\`\`ot-verdict\n${JSON.stringify(json)}\n\`\`\``;
};

const FAIL = verdict({
  findings: [
    {
      endLine: null,
      line: 2,
      message: 'Not readonly.',
      path: 'src/a.ts',
      severity: 'error',
      suggestion: '  readonly id: string;',
    },
  ],
  status: 'fail',
  summary: 'One.',
});

interface Recorded {
  readonly completed: {
    readonly conclusion: CheckConclusion;
    readonly name: string;
  }[];
  readonly disposed: string[];
  readonly prompts: string[];
  readonly reviews: (readonly ReviewCommentDraft[])[];
  readonly started: string[];
}

const setup = (input: {
  readonly agent?: (prompt: string) => CheckAgentResult;
  readonly comments?: readonly string[];
  readonly diff?: string;
  readonly files?: readonly CheckSourceFile[];
  readonly pr?: Partial<PullRequestInfo>;
}): { readonly deps: PrChecksDeps; readonly recorded: Recorded } => {
  const recorded: Recorded = {
    completed: [],
    disposed: [],
    prompts: [],
    reviews: [],
    started: [],
  };
  const deps: PrChecksDeps = {
    agent: {
      run: async ({ prompt }) => {
        recorded.prompts.push(prompt);

        return input.agent?.(prompt) ?? { kind: 'ok', output: FAIL };
      },
    },
    checkout: {
      prepare: async (sha) => {
        return {
          dispose: async () => {
            recorded.disposed.push(sha);
          },
          path: `/tmp/${sha}`,
        };
      },
    },
    github: {
      createReview: async ({ comments }) => {
        recorded.reviews.push(comments);
      },
      getDiff: async () => input.diff ?? DIFF,
      getPullRequest: async () => ({ ...PR, ...input.pr }),
      listCheckFiles: async () => input.files ?? [checkFile('readonly')],
      listReviewComments: async () => {
        return (input.comments ?? []).map((body) => ({
          body,
          isOutdated: false,
        }));
      },
    },
    logger: { info: () => undefined, warn: () => undefined },
    reporter: {
      annotates: true,
      complete: async ({ conclusion, handle }) => {
        recorded.completed.push({ conclusion, name: handle.name });
      },
      start: async ({ name }) => {
        recorded.started.push(name);

        return { id: name, name, url: `https://example.test/${name}` };
      },
    },
  };

  return { deps, recorded };
};

const OPTIONS = { concurrency: 2, signal: undefined };

describe('runPrChecks', () => {
  describe('when the PR is not opted in', () => {
    it('posts nothing', async () => {
      const { deps, recorded } = setup({ pr: { labels: [] } });
      const report = await runPrChecks(deps, OPTIONS);

      expect(report).toMatchObject({ kind: 'not-run', reason: 'not-opted-in' });
      expect(recorded.started).toEqual([]);
    });
  });

  describe('when the PR is a draft', () => {
    it('posts nothing', async () => {
      const { deps } = setup({ pr: { draft: true } });

      expect(await runPrChecks(deps, OPTIONS)).toMatchObject({
        reason: 'draft',
      });
    });
  });

  describe('when a check fails', () => {
    it('completes its row neutral and posts one review with the suggestion', async () => {
      const { deps, recorded } = setup({});
      const report = await runPrChecks(deps, OPTIONS);

      expect(recorded.started).toEqual(['ot-check/readonly']);
      expect(recorded.completed).toEqual([
        { conclusion: 'neutral', name: 'ot-check/readonly' },
      ]);
      expect(recorded.reviews).toHaveLength(1);
      expect(recorded.reviews[0]?.[0]?.body).toContain('```suggestion');
      expect(recorded.disposed).toEqual(['head']);
      expect(report.kind === 'ran' && report.checks[0]?.postedComments).toBe(1);
    });

    describe('when the check is blocking', () => {
      it('fails the row', async () => {
        const { deps, recorded } = setup({
          files: [checkFile('readonly', 'mode: blocking\n')],
        });

        await runPrChecks(deps, OPTIONS);

        expect(recorded.completed[0]?.conclusion).toBe('failure');
      });
    });

    describe('when the finding already has a current comment', () => {
      it('does not post it again', async () => {
        const first = setup({});
        const report = await runPrChecks(first.deps, OPTIONS);
        const posted =
          report.kind === 'ran' ? report.checks[0]?.result : undefined;
        const fingerprint =
          posted?.kind === 'fail' ? posted.findings[0]?.fingerprint : '';
        const second = setup({
          comments: [`x\n${fingerprintMarker(fingerprint ?? '')}`],
        });

        await runPrChecks(second.deps, OPTIONS);

        expect(second.recorded.reviews).toEqual([]);
      });
    });
  });

  describe('when the agent gives no verdict', () => {
    it('records an error and fails closed only for blocking', async () => {
      const { deps, recorded } = setup({
        agent: () => ({ kind: 'ok', output: 'I looked.' }),
        files: [
          checkFile('advisory-one'),
          checkFile('blocking-one', 'mode: blocking\n'),
        ],
      });

      await runPrChecks(deps, OPTIONS);

      expect(
        recorded.completed.toSorted((a, b) => a.name.localeCompare(b.name)),
      ).toEqual([
        { conclusion: 'neutral', name: 'ot-check/advisory-one' },
        { conclusion: 'failure', name: 'ot-check/blocking-one' },
      ]);
    });
  });

  describe('when no changed file matches a check', () => {
    it('posts no row and runs no agent', async () => {
      const { deps, recorded } = setup({
        files: [checkFile('docs', "paths: ['docs/**']\n")],
      });
      const report = await runPrChecks(deps, OPTIONS);

      expect(recorded.started).toEqual([]);
      expect(recorded.prompts).toEqual([]);
      expect(report.kind === 'ran' && report.checks[0]?.result).toMatchObject({
        kind: 'skipped',
        reason: 'no-matching-files',
      });
    });
  });

  describe('when the diff is too large', () => {
    it('skips every check without an agent run', async () => {
      const added = Array.from(
        { length: 2001 },
        (_, index) => `+line ${index}`,
      );
      const diff = [
        'diff --git a/src/big.ts b/src/big.ts',
        'new file mode 100644',
        '--- /dev/null',
        '+++ b/src/big.ts',
        '@@ -0,0 +1,2001 @@',
        ...added,
      ].join('\n');
      const { deps, recorded } = setup({ diff });

      await runPrChecks(deps, OPTIONS);

      expect(recorded.prompts).toEqual([]);
      expect(recorded.completed).toEqual([
        { conclusion: 'skipped', name: 'ot-check/readonly' },
      ]);
    });
  });

  describe('when the PR adds a check file', () => {
    it('posts it as skipped, because checks come from the base commit', async () => {
      const diff = [
        DIFF,
        'diff --git a/.agents/checks/new-rule.md b/.agents/checks/new-rule.md',
        'new file mode 100644',
        '--- /dev/null',
        '+++ b/.agents/checks/new-rule.md',
        '@@ -0,0 +1 @@',
        '+---',
      ].join('\n');
      const { deps, recorded } = setup({ diff });

      await runPrChecks(deps, OPTIONS);

      expect(recorded.completed).toContainEqual({
        conclusion: 'skipped',
        name: 'ot-check/new-rule',
      });
    });
  });

  describe('when a check file is invalid', () => {
    it('posts a neutral error row for it', async () => {
      const { deps, recorded } = setup({
        files: [
          { content: 'no frontmatter', path: '.agents/checks/broken.md' },
        ],
      });
      const report = await runPrChecks(deps, OPTIONS);

      expect(recorded.completed).toEqual([
        { conclusion: 'neutral', name: 'ot-check/broken' },
      ]);
      expect(report.kind === 'ran' && report.configErrors).toHaveLength(1);
    });
  });

  describe('when the checkout fails', () => {
    it('completes every started row as an error', async () => {
      const { deps, recorded } = setup({});
      const failing: PrChecksDeps = {
        ...deps,
        checkout: {
          prepare: async () => {
            throw new Error('fetch failed');
          },
        },
      };
      const report = await runPrChecks(failing, OPTIONS);

      expect(recorded.completed).toEqual([
        { conclusion: 'neutral', name: 'ot-check/readonly' },
      ]);
      expect(report.kind === 'ran' && report.checks[0]?.result).toMatchObject({
        kind: 'error',
        reason: 'driver-failed',
      });
    });
  });

  describe('when the reporter cannot annotate', () => {
    it('posts findings without a suggestion as comments too', async () => {
      const output = verdict({
        findings: [
          {
            endLine: null,
            line: 2,
            message: 'Not readonly.',
            path: 'src/a.ts',
            severity: 'warning',
            suggestion: null,
          },
        ],
        status: 'fail',
        summary: 'One.',
      });
      const { deps, recorded } = setup({
        agent: () => ({ kind: 'ok', output }),
      });

      await runPrChecks(
        { ...deps, reporter: { ...deps.reporter, annotates: false } },
        OPTIONS,
      );

      expect(recorded.reviews[0]).toHaveLength(1);
    });
  });
});
