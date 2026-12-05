import { describe, expect, it } from 'vitest';

import { screenshotFileNames, screenshotStem } from '../screenshot.ts';

describe('screenshotStem', () => {
  it('names the root path root', () => {
    expect(screenshotStem('/')).toBe('root');
  });

  it('sanitizes a path and query', () => {
    expect(screenshotStem('/evals/runs?repo=a%20b')).toBe(
      'evals-runs-repo-a-20b',
    );
  });

  it('caps a long stem without a trailing dash', () => {
    const stem = screenshotStem(`/${'a'.repeat(79)}/bbb`);

    expect(stem.length).toBeLessThanOrEqual(80);
    expect(stem.endsWith('-')).toBe(false);
  });
});

describe('screenshotFileNames', () => {
  it('de-duplicates colliding stems in order', () => {
    expect(screenshotFileNames(['/', '/evals', '/evals/', '/Evals'])).toEqual([
      'root.png',
      'evals.png',
      'evals-2.png',
      'evals-3.png',
    ]);
  });
});
