import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MEDIA_CATALOG } from '@openthrottle/openthrottle-social';
import { describe, expect, it } from 'vitest';

import { EPISODES } from '../../episodes/registry.ts';
import { buildMediaCatalog, getMediaSurfaces } from '../buildMediaCatalog.ts';
import { readGatedPrefixes } from '../readGatedPrefixes.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');

const loadGatedPrefixes = async (): Promise<ReadonlyArray<string>> => {
  const source = await readFile(
    join(root, 'packages/react-router-auth/src/utils/middleware.ts'),
    'utf8',
  );
  const prefixes = readGatedPrefixes(source);

  if (!prefixes.ok) {
    throw new Error(prefixes.error);
  }

  return prefixes.value;
};

describe('buildMediaCatalog', () => {
  // The drift gate: the committed catalog is what the registry builds today. When it fails,
  // run `pnpm run social:media-catalog -- --write`.
  it('equals the committed catalog in the social package', async () => {
    const built = buildMediaCatalog(await loadGatedPrefixes());

    expect(built).toEqual(MEDIA_CATALOG);
  });

  it('lists only flows whose episode is not blocked', async () => {
    const built = buildMediaCatalog(await loadGatedPrefixes());

    expect(built.flows.length).toBeGreaterThan(0);
    built.flows.forEach((flow) => {
      expect(EPISODES[flow.id]?.production.blockedOn).toEqual([]);
      expect(flow.beats.map((beat) => beat.index)).toEqual(
        flow.beats.map((_, index) => index),
      );
    });
  });

  it('marks flows that hold a live run open', async () => {
    const built = buildMediaCatalog(await loadGatedPrefixes());
    const live = built.flows
      .filter((flow) => flow.liveRun)
      .map((flow) => flow.id);

    expect(live).toContain('12-watch-run-live');
  });
});

describe('getMediaSurfaces', () => {
  it('keeps ungated routes in the seeded state', () => {
    expect(getMediaSurfaces([]).find((s) => s.path === '/plans')).toEqual({
      demoStates: ['seeded'],
      path: '/plans',
    });
  });

  it('drops a route that is a gated prefix or under one', () => {
    const paths = getMediaSurfaces(['/rules', '/plans']).map((s) => s.path);

    expect(paths).not.toContain('/rules');
    expect(paths).not.toContain('/plans');
    expect(paths).toContain('/dashboard');
  });

  it('keeps every surface the current auth middleware leaves ungated', async () => {
    const paths = getMediaSurfaces(await loadGatedPrefixes()).map(
      (s) => s.path,
    );

    expect(paths).toEqual([
      '/dashboard',
      '/plans',
      '/queues',
      '/rules',
      '/schedule',
      '/skills',
      '/usage',
    ]);
  });
});
