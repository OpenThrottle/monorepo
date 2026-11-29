import { describe, expect, it } from 'vitest';

import type { MediaCatalog } from '../../types/media-catalog.ts';
import type { MediaSpec } from '../../types/social-post.ts';
import { checkMediaAgainstCatalog } from '../checkMediaAgainstCatalog.ts';

const CATALOG: MediaCatalog = {
  flows: [
    {
      beats: [
        { action: 'Open the plan.', index: 0, name: 'hook' },
        { action: 'Click a task.', index: 1, name: 'task' },
      ],
      id: 'demo-flow',
      liveRun: false,
      title: 'Demo flow',
    },
  ],
  surfaces: [{ demoStates: ['seeded'], path: '/plans' }],
};

const clip = (
  fromBeat: number,
  toBeat: number,
  flowId = 'demo-flow',
): MediaSpec => {
  return {
    alt: 'A plan page.',
    flowId,
    fromBeat,
    kind: 'clip',
    maxSeconds: 30,
    toBeat,
    tweetIndex: 0,
  };
};

const surface = (path: string, demoState: string): MediaSpec => {
  return {
    alt: 'A page.',
    capture: { demoState, kind: 'surface', path },
    kind: 'screenshot',
    tweetIndex: 0,
  };
};

describe('checkMediaAgainstCatalog', () => {
  describe('when there is nothing to check', () => {
    it('passes no media and manual media', () => {
      expect(checkMediaAgainstCatalog(undefined, CATALOG)).toBeUndefined();
      expect(
        checkMediaAgainstCatalog({ kind: 'manual', note: 'x' }, CATALOG),
      ).toBeUndefined();
    });
  });

  describe('when the spec is a clip', () => {
    it('accepts beats inside the flow', () => {
      expect(checkMediaAgainstCatalog(clip(0, 1), CATALOG)).toBeUndefined();
    });

    it('names an unknown flow', () => {
      expect(checkMediaAgainstCatalog(clip(0, 1, 'nope'), CATALOG)).toContain(
        'flowId "nope" is not in the media catalog; pick from the media catalog (pnpm run social:media-catalog)',
      );
    });

    it('names a toBeat past the last beat', () => {
      expect(checkMediaAgainstCatalog(clip(0, 2), CATALOG)).toContain(
        'toBeat 2 is outside flow "demo-flow", which has beats 0 to 1',
      );
    });

    it('names a fromBeat past the last beat', () => {
      expect(checkMediaAgainstCatalog(clip(5, 6), CATALOG)).toContain(
        'fromBeat 5',
      );
    });
  });

  describe('when the spec is a flow still', () => {
    const still = (flowId: string, beat: number): MediaSpec => {
      return {
        alt: 'A step.',
        capture: { beat, flowId, kind: 'flow' },
        kind: 'screenshot',
        tweetIndex: 0,
      };
    };

    it('accepts a beat inside the flow', () => {
      expect(
        checkMediaAgainstCatalog(still('demo-flow', 1), CATALOG),
      ).toBeUndefined();
    });

    it('rejects an unknown flow and an out-of-range beat', () => {
      expect(checkMediaAgainstCatalog(still('nope', 0), CATALOG)).toContain(
        'flowId "nope"',
      );
      expect(
        checkMediaAgainstCatalog(still('demo-flow', 2), CATALOG),
      ).toContain('beat 2 is outside');
    });
  });

  describe('when the spec is a surface still', () => {
    it('accepts a known path in a known demo state', () => {
      expect(
        checkMediaAgainstCatalog(surface('/plans', 'seeded'), CATALOG),
      ).toBeUndefined();
    });

    it('rejects an unknown path', () => {
      expect(
        checkMediaAgainstCatalog(surface('/generators', 'seeded'), CATALOG),
      ).toContain('surface path "/generators" is not in the media catalog');
    });

    it('rejects an unknown demo state', () => {
      expect(
        checkMediaAgainstCatalog(surface('/plans', 'empty'), CATALOG),
      ).toContain('demoState "empty"');
    });
  });
});
