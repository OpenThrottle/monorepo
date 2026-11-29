import type { MediaCatalog } from '@openthrottle/openthrottle-social';
import { describe, expect, it } from 'vitest';

import { renderMediaCatalogFile } from '../renderMediaCatalogFile.ts';

const catalogWith = (action: string, title: string): MediaCatalog => {
  return {
    flows: [
      {
        beats: [{ action, index: 0, name: 'open' }],
        id: 'demo',
        liveRun: false,
        title,
      },
    ],
    surfaces: [{ demoStates: ['seeded'], path: '/dashboard' }],
  };
};

describe('renderMediaCatalogFile', () => {
  it('writes the generated header, the type import and the exported catalog', () => {
    const source = renderMediaCatalogFile(catalogWith('Open it', 'Demo'));

    expect(source).toContain('GENERATED');
    expect(source).toContain(
      `import type { MediaCatalog } from '../types/media-catalog.ts';`,
    );
    expect(source).toContain('export const MEDIA_CATALOG: MediaCatalog = {');
    expect(source.endsWith(';\n')).toBe(true);
  });

  it('renders short strings single-quoted, in the order the catalog gives', () => {
    const source = renderMediaCatalogFile(catalogWith('Open it', 'Demo'));

    expect(source).toContain(`id: 'demo'`);
    expect(source).toContain(`liveRun: false`);
    expect(source).toContain(`demoStates: ['seeded']`);
    expect(source).toContain(`path: '/dashboard'`);
    expect(source.indexOf('beats:')).toBeLessThan(source.indexOf('id:'));
  });

  it('escapes quotes and backslashes in a short string', () => {
    const source = renderMediaCatalogFile(catalogWith(`it's a\\b`, 'Demo'));

    expect(source).toContain(`'it\\'s a\\\\b'`);
  });

  it('writes a long string as a template literal', () => {
    const long = 'a'.repeat(41);
    const source = renderMediaCatalogFile(catalogWith(long, 'Demo'));

    expect(source).toContain(`action: \`${long}\``);
  });

  it('escapes backticks and ${ inside a template literal', () => {
    const action = 'Click `Run` then read ${plan} and keep going for a while';
    const source = renderMediaCatalogFile(catalogWith(action, 'Demo'));

    expect(source).toContain('\\`Run\\`');
    expect(source).toContain('\\${plan}');
    expect(source).not.toContain('read ${plan}');
  });

  it('keeps a quote inside a long string unescaped, since a template literal needs none', () => {
    const action = `Say "hi" and it's fine, then carry on for a good while longer`;
    const source = renderMediaCatalogFile(catalogWith(action, 'Demo'));

    expect(source).toContain(action);
  });
});
