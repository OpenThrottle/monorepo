import { sleep, toErrorMessage } from '@openthrottle/nodejs-utils';

import type { GraphqlFn } from './eval-graphql.ts';

/** @description The server's rate-limit rejection, as it appears in a GraphQL error. */
const THROTTLED = 'ThrottlerException';

/**
 * @description Options of {@link withThrottleRetry}.
 * @public
 */
export interface ThrottleRetryOptions {
  readonly attempts: number;
  readonly delayMs: number;
}

/**
 * @description A {@link GraphqlFn} that waits and asks again when the server rate-limits it. The
 * server allows a fixed number of calls per query per minute, and reading every label takes more
 * than that. Any other error, and the last attempt's, is passed through.
 * @public
 */
export const withThrottleRetry = (
  graphql: GraphqlFn,
  options: ThrottleRetryOptions,
): GraphqlFn => {
  const { attempts, delayMs } = options;

  const attempt = async (
    query: string,
    variables: Readonly<Record<string, unknown>>,
    left: number,
  ): ReturnType<GraphqlFn> => {
    try {
      return await graphql(query, variables);
    } catch (error) {
      if (left <= 1 || !toErrorMessage(error).includes(THROTTLED)) {
        throw error;
      }

      await sleep(delayMs);

      return attempt(query, variables, left - 1);
    }
  };

  return (query, variables) => {
    return attempt(query, variables, attempts);
  };
};
