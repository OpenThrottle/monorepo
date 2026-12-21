import { describe, expect, it } from 'vitest';

import { getApexLinks } from '../apex';

describe('getApexLinks', () => {
  const links = getApexLinks('https://github.com/OpenThrottle/apex');

  it('keeps the repository URL', () => {
    expect(links.repositoryUrl).toBe('https://github.com/OpenThrottle/apex');
  });

  it('links downloads to the latest release', () => {
    expect(links.releasesUrl).toBe(
      'https://github.com/OpenThrottle/apex/releases/latest',
    );
  });
});
