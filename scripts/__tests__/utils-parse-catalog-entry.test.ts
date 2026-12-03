import { describe, expect, it } from 'vitest';

import { parseCatalogEntry } from '../utils/parseCatalogEntry.ts';

describe('parseCatalogEntry', () => {
  it('reads a bare key and version', () => {
    expect(parseCatalogEntry('  react: ^19.0.0')).toEqual({ dependency: 'react', version: '^19.0.0' }); // prettier-ignore
  });

  it('strips quotes from the key and the version', () => {
    expect(parseCatalogEntry(`  '@scope/pkg': '^1.2.3'`)).toEqual({ dependency: '@scope/pkg', version: '^1.2.3' }); // prettier-ignore
    expect(parseCatalogEntry(`  "left-pad" : "1.0.0"  `)).toEqual({ dependency: 'left-pad', version: '1.0.0' }); // prettier-ignore
  });

  it('keeps a version that is not fully quoted, comment and all', () => {
    expect(parseCatalogEntry(`  react: 19.0.0 # pinned`)).toEqual({ dependency: 'react', version: '19.0.0 # pinned' }); // prettier-ignore
    expect(parseCatalogEntry(`  react: 'x`)).toEqual({ dependency: 'react', version: `'x` }); // prettier-ignore
  });

  it('splits at the first colon of an unquoted key', () => {
    expect(parseCatalogEntry('    foo: bar: baz')).toEqual({ dependency: 'foo', version: 'bar: baz' }); // prettier-ignore
  });

  it('rejects unindented, blank, colon-less and valueless lines', () => {
    expect(parseCatalogEntry('catalog: x')).toBeUndefined();
    expect(parseCatalogEntry('   ')).toBeUndefined();
    expect(parseCatalogEntry('  just words')).toBeUndefined();
    expect(parseCatalogEntry('  react:')).toBeUndefined();
  });
});
