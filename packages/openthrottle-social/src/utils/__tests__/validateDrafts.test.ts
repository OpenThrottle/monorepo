import { describe, expect, it } from 'vitest';

import { MEDIA_CATALOG } from '../../data/media-catalog.ts';
import { validateDrafts } from '../validateDrafts.ts';

const SURFACE_DRAFT = {
  kind: 'single',
  media: {
    alt: 'The OpenThrottle plans table with a plan in progress.',
    capture: { demoState: 'seeded', kind: 'surface', path: '/plans' },
    kind: 'screenshot',
    tweetIndex: 0,
  },
  postOn: '2026-12-07',
  text: 'Every plan, in one table.',
};

const CLIP_DRAFT = {
  kind: 'single',
  media: {
    alt: 'The dashboard opening onto the activity panel, then the plans table.',
    flowId: '21-dashboard-tour',
    fromBeat: 0,
    kind: 'clip',
    maxSeconds: 20,
    toBeat: 2,
    tweetIndex: 0,
  },
  postOn: '2026-12-08',
  text: 'A tour of the dashboard.',
};

const verdicts = (drafts: ReadonlyArray<unknown>): ReadonlyArray<string> => {
  const result = validateDrafts(JSON.stringify(drafts));

  return result.ok ? result.value.map((verdict) => verdict.line) : [];
};

describe('validateDrafts', () => {
  it('gives one verdict per draft', () => {
    const result = validateDrafts(
      JSON.stringify([
        { kind: 'single', postOn: '2026-12-07', text: 'fine' },
        { kind: 'single', postOn: '2026-12-08', text: 'x'.repeat(281) },
      ]),
    );

    expect(result.ok && result.value.map((verdict) => verdict.ok)).toEqual([
      true,
      false,
    ]);
    expect(result.ok && result.value[0]?.line).toBe(
      'draft 0: ok single 2026-12-07 lengths=4',
    );
    expect(result.ok && result.value[1]?.line).toContain('too-long');
  });

  it('refuses input that is not a JSON array', () => {
    expect(validateDrafts('{}').ok).toBe(false);
    expect(validateDrafts('nope').ok).toBe(false);
  });

  describe('media drafts', () => {
    it('ships a catalog the example drafts can name', () => {
      expect(MEDIA_CATALOG.surfaces.map((surface) => surface.path)).toContain(
        '/plans',
      );
      expect(MEDIA_CATALOG.flows.map((flow) => flow.id)).toContain(
        '21-dashboard-tour',
      );
    });

    it('accepts a screenshot of a surface and a clip of a flow', () => {
      expect(verdicts([SURFACE_DRAFT, CLIP_DRAFT])).toEqual([
        'draft 0: ok single 2026-12-07 lengths=25',
        'draft 1: ok single 2026-12-08 lengths=24',
      ]);
    });

    it('rejects a surface, a flow and a beat outside the catalog', () => {
      const lines = verdicts([
        {
          ...SURFACE_DRAFT,
          media: {
            ...SURFACE_DRAFT.media,
            capture: { demoState: 'seeded', kind: 'surface', path: '/ide' },
          },
        },
        { ...CLIP_DRAFT, media: { ...CLIP_DRAFT.media, flowId: 'made-up' } },
        { ...CLIP_DRAFT, media: { ...CLIP_DRAFT.media, toBeat: 99 } },
      ]);

      expect(lines).toHaveLength(3);
      expect(lines[0]).toContain(
        'surface path "/ide" is not in the media catalog',
      );
      expect(lines[1]).toContain(
        'flowId "made-up" is not in the media catalog',
      );
      expect(lines[2]).toContain(
        'toBeat 99 is outside flow "21-dashboard-tour"',
      );
      lines.forEach((line) => {
        expect(line).toContain('INVALID media');
        expect(line).toContain('pnpm run social:media-catalog');
      });
    });

    it('rejects free-text media and media on a poll', () => {
      const lines = verdicts([
        { ...SURFACE_DRAFT, media: 'a screenshot of the plans page' },
        {
          durationMinutes: 1440,
          kind: 'poll',
          media: SURFACE_DRAFT.media,
          options: ['One', 'Two'],
          postOn: '2026-12-09',
          text: 'Pick one?',
        },
      ]);

      expect(lines[0]).toContain('not free text');
      expect(lines[1]).toContain('does not allow media on a poll');
    });
  });
});
