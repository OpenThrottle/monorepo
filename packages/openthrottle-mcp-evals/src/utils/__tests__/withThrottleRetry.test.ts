import { describe, expect, it, vi } from 'vitest';

import type { GraphqlFn } from '../eval-graphql.ts';
import { withThrottleRetry } from '../withThrottleRetry.ts';

const throttled = new Error('ThrottlerException: Too Many Requests');
const options = { attempts: 2, delayMs: 0 };

describe('withThrottleRetry', () => {
  it('asks again after a rate-limit rejection', async () => {
    const graphql = vi
      .fn<GraphqlFn>()
      .mockRejectedValueOnce(throttled)
      .mockResolvedValue({ ok: true });

    await expect(
      withThrottleRetry(graphql, options)('query', {}),
    ).resolves.toEqual({ ok: true });
    expect(graphql).toHaveBeenCalledTimes(2);
  });

  it('gives up after the last attempt', async () => {
    const graphql = vi.fn<GraphqlFn>().mockRejectedValue(throttled);

    await expect(
      withThrottleRetry(graphql, options)('query', {}),
    ).rejects.toThrow('Too Many Requests');
    expect(graphql).toHaveBeenCalledTimes(2);
  });

  it('passes any other error straight through', async () => {
    const graphql = vi.fn<GraphqlFn>().mockRejectedValue(new Error('nope'));

    await expect(
      withThrottleRetry(graphql, options)('query', {}),
    ).rejects.toThrow('nope');
    expect(graphql).toHaveBeenCalledTimes(1);
  });
});
