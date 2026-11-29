import { describe, expect, it } from 'vitest';

import { getMediaSpecHashInput } from '../getMediaSpecHashInput.ts';

describe('getMediaSpecHashInput', () => {
  it('sorts keys so equal specs give equal strings', () => {
    const a = getMediaSpecHashInput({ kind: 'manual', note: 'x' });
    // eslint-disable-next-line sort-keys -- the unsorted order is the point of this test
    const b = getMediaSpecHashInput({ note: 'x', kind: 'manual' });

    expect(a).toBe(b);
    expect(a).toBe('{"kind":"manual","note":"x"}');
  });

  it('sorts nested keys', () => {
    /* eslint-disable sort-keys -- unsorted on purpose */
    const text = getMediaSpecHashInput({
      alt: 'a',
      capture: { path: '/p', kind: 'surface', demoState: 's' },
      kind: 'screenshot',
      tweetIndex: 0,
    });
    /* eslint-enable sort-keys */

    expect(text).toContain('{"demoState":"s","kind":"surface","path":"/p"}');
  });
});
