/**
 * One POST-a-mutation path shared by every telemetry stream (skill events,
 * skill outcomes, token usage), so failure classification lives in one place.
 *
 * Every failure is classified PERMANENT or TRANSIENT. A permanent failure is
 * the server saying "this payload is wrong" — re-sending the same bytes can
 * never succeed, so the drain moves it to dead-letter instead of retrying it
 * forever. Everything else (network, timeout, 5xx, auth, a missing endpoint)
 * is transient: fixing the environment makes the same line deliverable.
 *
 * Auth failures are deliberately TRANSIENT. A missing or expired token is an
 * environment problem, and dead-lettering on it would discard every line
 * buffered while the token was wrong.
 *
 * Schema skew is TRANSIENT too, whatever its code. When the hooks are newer
 * than the server they post to (a server not yet restarted onto the commit
 * that added a field), the server rejects a field, argument, type or enum
 * value it does not know yet. Restarting or upgrading the server makes the
 * same bytes deliverable, so the line stays buffered: a stuck buffer raises
 * BUFFER_STALE / BUFFER_GROWING, where a dead letter used to drop it silently.
 */
import { isRecord, toErrorMessage } from '@openthrottle/nodejs-utils';

import type { HookFetch, PostFailure, PostResult } from '../types.ts';

/** @description Apollo / Nest codes meaning the payload itself was rejected. */
const PERMANENT_GRAPHQL_CODES: readonly string[] = [
  'BAD_REQUEST',
  'BAD_USER_INPUT',
  'GRAPHQL_PARSE_FAILED',
  'GRAPHQL_VALIDATION_FAILED',
];

/**
 * @description graphql-js messages for a name the server's schema does not define yet:
 * an unknown input field, output field, argument, type or enum value.
 */
const SCHEMA_SKEW_MESSAGE_PATTERNS: readonly RegExp[] = [
  /Field "[^"]+" is not defined by type "[^"]+"/,
  /Cannot query field "[^"]+" on type "[^"]+"/,
  /Unknown argument "[^"]+" on field "[^"]+"/,
  /Unknown type "[^"]+"/,
  /Value "[^"]+" does not exist in "[^"]+" enum/,
];

/**
 * @description True when a GraphQL error message says the server's schema lacks a name the
 * client sent — a server older than the hooks, not a bad payload.
 *
 * @public
 */
export const isSchemaSkewMessage = (message: string): boolean => {
  return SCHEMA_SKEW_MESSAGE_PATTERNS.some((pattern) => pattern.test(message));
};

/** @description 4xx statuses that are about the environment, not the payload. */
const TRANSIENT_CLIENT_STATUSES: readonly number[] = [401, 403, 408, 429];

/**
 * @description True for a 4xx that re-sending cannot fix.
 *
 * @public
 */
export const isPermanentHttpStatus = (status: number): boolean => {
  return (
    status >= 400 && status < 500 && !TRANSIENT_CLIENT_STATUSES.includes(status)
  );
};

const readStatusCode = (extensions: Record<string, unknown>): number | null => {
  const original = extensions.originalError;
  if (isRecord(original) && typeof original.statusCode === 'number') {
    return original.statusCode;
  }
  return null;
};

/**
 * @description Read GraphQL `errors` from a JSON payload: null when there are none, else the
 * joined messages and whether ANY of them is a permanent rejection. A schema
 * skew error is never permanent, so a batch rejected only for skew is retried.
 *
 * @public
 */
export const readGraphqlErrors = (
  payload: unknown,
): { message: string; permanent: boolean } | null => {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.errors) ||
    !payload.errors.length
  ) {
    return null;
  }

  let permanent = false;
  const messages: string[] = [];
  for (const error of payload.errors) {
    if (!isRecord(error)) {
      continue;
    }
    const message = typeof error.message === 'string' ? error.message : '';
    messages.push(message);
    if (isSchemaSkewMessage(message)) {
      continue;
    }
    const extensions = isRecord(error.extensions) ? error.extensions : {};
    const code = typeof extensions.code === 'string' ? extensions.code : '';
    const status = readStatusCode(extensions);
    if (
      PERMANENT_GRAPHQL_CODES.includes(code) ||
      (status !== null && isPermanentHttpStatus(status))
    ) {
      permanent = true;
    }
  }

  return { message: messages.join('; '), permanent };
};

/** @description Read `data.<field>` from a JSON payload (undefined when absent). */
const readMutationData = (payload: unknown, field: string): unknown => {
  return isRecord(payload) && isRecord(payload.data)
    ? payload.data[field]
    : undefined;
};

const transient = (reason: string): PostFailure => {
  return {
    ok: false,
    permanent: false,
    reason,
  };
};

/**
 * @description The arguments every mutation POST takes.
 *
 * @public
 */
export interface PostMutationArgs {
  authToken: string;
  fetchImpl: HookFetch;
  field: string;
  graphqlUrl: string | null;
  /**
   * The same variables minus every OPTIONAL field newer than the oldest server
   * we still deliver to. Sent once, only when the server rejects `variables`
   * for naming an input field it does not define. Schema skew alone is
   * transient (the line would stay buffered until the server is upgraded), but
   * for a field the server can do without, delivering the record now beats
   * holding it for a server that may never be upgraded — a foreign repo's
   * operator may pin an older one.
   */
  legacyVariables?: Record<string, unknown>;
  query: string;
  timeoutMs: number;
  variables: Record<string, unknown>;
}

/** @description The validation message for an input field the server's schema lacks. */
const UNKNOWN_INPUT_FIELD = /Field "[^"]+" is not defined by type/;

/**
 * @description A shallow copy of `record` without `field`, for building `legacyVariables`.
 *
 * @public
 */
export const omitField = (
  record: Record<string, unknown>,
  field: string,
): Record<string, unknown> => {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => {
      return key !== field;
    }),
  );
};

const postMutationOnce = async ({
  authToken,
  fetchImpl,
  graphqlUrl,
  query,
  timeoutMs,
  variables,
  field,
}: PostMutationArgs): Promise<PostFailure | { data: unknown; ok: true }> => {
  if (typeof fetchImpl !== 'function') {
    return transient('fetch unavailable');
  }
  if (!graphqlUrl) {
    return transient('missing graphql url');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response;
  try {
    response = await fetchImpl(graphqlUrl, {
      body: JSON.stringify({ query, variables }),
      headers,
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') {
      return transient('timeout');
    }
    if (err instanceof Error) {
      return transient(err.message);
    }
    return transient(String(err));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (err) {
    // A proxy's HTML error page lands here; its status says whose fault it is.
    return {
      ok: false,
      permanent: isPermanentHttpStatus(response.status),
      reason: `invalid json (${response.status}): ${toErrorMessage(err)}`,
    };
  }

  const errors = readGraphqlErrors(payload);
  if (errors !== null) {
    return { ok: false, permanent: errors.permanent, reason: errors.message };
  }

  if (!response.ok) {
    return {
      ok: false,
      permanent: isPermanentHttpStatus(response.status),
      reason: `http ${response.status}`,
    };
  }

  return { data: readMutationData(payload, field), ok: true };
};

/**
 * @description The mutation POST every stream shares: transport, timeout, and the one
 * failure classification. On success it hands back `data.<field>` unread, so a
 * caller picks the shape it needs (an id, a counts object).
 */
const postMutation = async (
  args: PostMutationArgs,
): Promise<PostFailure | { data: unknown; ok: true }> => {
  const posted = await postMutationOnce(args);
  const { legacyVariables } = args;
  if (
    posted.ok ||
    legacyVariables === undefined ||
    !UNKNOWN_INPUT_FIELD.test(posted.reason)
  ) {
    return posted;
  }

  return postMutationOnce({ ...args, variables: legacyVariables });
};

/**
 * @description POST one mutation and read `data.<field>.id`. Never throws.
 *
 * @public
 */
export const postGraphqlMutation = async (
  args: PostMutationArgs,
): Promise<PostResult> => {
  const posted = await postMutation(args);
  if (!posted.ok) {
    return posted;
  }

  const node = posted.data;
  if (isRecord(node) && node.id != null && String(node.id)) {
    return { id: String(node.id), ok: true };
  }

  return transient(`missing ${args.field}.id`);
};

/**
 * @description POST one mutation and return the parsed `data.<field>` object — for
 * mutations that report counts rather than an id. Same failure classification
 * as `postGraphqlMutation`; a success whose field is not an object is a
 * transient failure. Never throws.
 *
 * @public
 */
export const postGraphqlMutationNode = async (
  args: PostMutationArgs,
): Promise<PostFailure | { node: Record<string, unknown>; ok: true }> => {
  const posted = await postMutation(args);
  if (!posted.ok) {
    return posted;
  }

  if (!isRecord(posted.data)) {
    return transient(`missing ${args.field}`);
  }

  return { node: posted.data, ok: true };
};

/**
 * @description POST a GraphQL operation and return `data.<field>` unread. Use this for
 * queries that return a list or a shape the caller wants to parse itself.
 * Never throws.
 *
 * @public
 */
export const postGraphqlField = async (
  args: PostMutationArgs,
): Promise<PostFailure | { data: unknown; ok: true }> => {
  return postMutation(args);
};
