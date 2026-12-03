import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveQueuePrefix } from './config.utils.ts';

describe('resolveQueuePrefix', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults to the bull namespace', () => {
    vi.stubEnv('OT_QUEUE_PREFIX', '');
    vi.stubEnv('OT_CONTAINER_PREFIX', '');

    expect(resolveQueuePrefix()).toBe('bull');
  });

  it('scopes a worktree by its container prefix, minus trailing dashes', () => {
    vi.stubEnv('OT_QUEUE_PREFIX', '');
    vi.stubEnv('OT_CONTAINER_PREFIX', ' wt-feature-x--- ');

    expect(resolveQueuePrefix()).toBe('bull:wt-feature-x');
  });

  it('falls back to the default when the container prefix is only dashes', () => {
    vi.stubEnv('OT_QUEUE_PREFIX', '');
    vi.stubEnv('OT_CONTAINER_PREFIX', '---');

    expect(resolveQueuePrefix()).toBe('bull');
  });

  it('honors the explicit override', () => {
    vi.stubEnv('OT_QUEUE_PREFIX', 'custom');
    vi.stubEnv('OT_CONTAINER_PREFIX', 'wt-x-');

    expect(resolveQueuePrefix()).toBe('custom');
  });
});
