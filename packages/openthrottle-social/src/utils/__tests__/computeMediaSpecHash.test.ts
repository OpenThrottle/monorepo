import { describe, expect, it, vi } from 'vitest';

import type { MediaSpec } from '../../types/social-post.ts';
import {
  computeMediaSpecHash,
  MEDIA_SPEC_HASH_PATHS,
} from '../computeMediaSpecHash.ts';
import type { GitRunner } from '../runGit.ts';

const spec: MediaSpec = {
  alt: 'a',
  capture: { demoState: 's', kind: 'surface', path: '/p' },
  kind: 'screenshot',
  tweetIndex: 0,
};

const gitWith = (trees: Readonly<Record<string, string>>) => {
  return vi.fn<GitRunner>(async (args) => {
    const path = (args[1] ?? '').replace('HEAD:', '');
    const tree = trees[path];

    return tree === undefined
      ? { error: 'unknown path', ok: false }
      : { ok: true, value: tree };
  });
};

const TREES = {
  'applications/openthrottle-developer': 'aaa',
  'packages/openthrottle-showroom': 'bbb',
  'packages/openthrottle-showroom/src/snapshot/data': 'ccc',
};

describe('computeMediaSpecHash', () => {
  it('asks git for the three tree hashes in the repo root', async () => {
    const git = gitWith(TREES);

    const result = await computeMediaSpecHash({ git, repoRoot: '/r', spec });

    expect(result.ok && result.value).toMatch(/^[0-9a-f]{64}$/);
    expect(git.mock.calls.map(([args, cwd]) => [args.join(' '), cwd])).toEqual(
      MEDIA_SPEC_HASH_PATHS.map((path) => [`rev-parse HEAD:${path}`, '/r']),
    );
  });

  it('is stable, and changes with the spec or any tree', async () => {
    const base = await computeMediaSpecHash({
      git: gitWith(TREES),
      repoRoot: '/r',
      spec,
    });
    const again = await computeMediaSpecHash({
      git: gitWith(TREES),
      repoRoot: '/r',
      spec,
    });
    const otherSpec = await computeMediaSpecHash({
      git: gitWith(TREES),
      repoRoot: '/r',
      spec: { ...spec, alt: 'b' },
    });
    const otherTree = await computeMediaSpecHash({
      git: gitWith({
        ...TREES,
        'packages/openthrottle-showroom/src/snapshot/data': 'zzz',
      }),
      repoRoot: '/r',
      spec,
    });

    expect(again).toEqual(base);
    expect(otherSpec).not.toEqual(base);
    expect(otherTree).not.toEqual(base);
  });

  it('returns an error instead of throwing when git fails', async () => {
    const result = await computeMediaSpecHash({
      git: gitWith({}),
      repoRoot: '/r',
      spec,
    });

    expect(result.ok).toBe(false);
  });
});
