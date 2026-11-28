import type { Mock } from 'vitest';
import { vi } from 'vitest';

/**
 * @description What {@link stubObjectUrls} installed: the two mocks, and
 * `restore` to put `URL` back the way it was.
 * @public
 */
export interface ObjectUrlStub {
  readonly createObjectURL: Mock<(object: Blob | MediaSource) => string>;
  readonly restore: () => void;
  readonly revokeObjectURL: Mock<(url: string) => void>;
}

/**
 * @description Patches `URL.createObjectURL` / `URL.revokeObjectURL`, which
 * jsdom lacks. Only the two methods are patched, never the `URL` global: React
 * Router needs the real class. Call `restore` in `afterEach`.
 * @public
 */
export const stubObjectUrls = (
  createUrl: () => string = () => 'blob:preview',
): ObjectUrlStub => {
  const originalCreate: unknown = Reflect.get(URL, 'createObjectURL');
  const originalRevoke: unknown = Reflect.get(URL, 'revokeObjectURL');
  const createObjectURL = vi.fn<(object: Blob | MediaSource) => string>(() => {
    return createUrl();
  });
  const revokeObjectURL = vi.fn<(url: string) => void>();
  Object.assign(URL, { createObjectURL, revokeObjectURL });

  const restoreMethod = (name: string, original: unknown): void => {
    if (original === undefined) {
      Reflect.deleteProperty(URL, name);
      return;
    }
    Reflect.set(URL, name, original);
  };

  const restore = (): void => {
    restoreMethod('createObjectURL', originalCreate);
    restoreMethod('revokeObjectURL', originalRevoke);
  };

  return { createObjectURL, restore, revokeObjectURL };
};
