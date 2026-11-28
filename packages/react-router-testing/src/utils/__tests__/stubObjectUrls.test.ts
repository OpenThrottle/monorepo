import { afterEach, describe, expect, it } from 'vitest';

import { stubObjectUrls } from '../stubObjectUrls';

const blob = new Blob(['x']);
// What the environment's URL carried before any stub, put back after each test.
const originalCreate: unknown = Reflect.get(URL, 'createObjectURL');
const originalRevoke: unknown = Reflect.get(URL, 'revokeObjectURL');

describe('stubObjectUrls', () => {
  afterEach(() => {
    Reflect.set(URL, 'createObjectURL', originalCreate);
    Reflect.set(URL, 'revokeObjectURL', originalRevoke);
  });

  it('installs mocks that answer the default blob URL', () => {
    const stub = stubObjectUrls();

    expect(URL.createObjectURL(blob)).toBe('blob:preview');
    URL.revokeObjectURL('blob:preview');

    expect(stub.createObjectURL).toHaveBeenCalledWith(blob);
    expect(stub.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });

  it('answers with a supplied createUrl', () => {
    stubObjectUrls(() => 'blob:custom');

    expect(URL.createObjectURL(blob)).toBe('blob:custom');
  });

  it('keeps the URL class itself in place', () => {
    const original = URL;

    stubObjectUrls();

    expect(globalThis.URL).toBe(original);
  });

  describe('when restore runs', () => {
    it('returns URL to the methods it had before the stub', () => {
      const stub = stubObjectUrls();

      stub.restore();

      expect(Reflect.get(URL, 'createObjectURL')).toBe(originalCreate);
      expect(Reflect.get(URL, 'revokeObjectURL')).toBe(originalRevoke);
    });

    it('puts back methods URL already had', () => {
      const previous = (): string => {
        return 'blob:previous';
      };
      Reflect.set(URL, 'createObjectURL', previous);
      const stub = stubObjectUrls();

      stub.restore();

      expect(Reflect.get(URL, 'createObjectURL')).toBe(previous);
    });
  });
});
