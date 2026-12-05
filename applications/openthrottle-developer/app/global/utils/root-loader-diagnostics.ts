import { isAuthError } from '@openthrottle/react-router-graphql';

import type { HealthCardFragment } from '~/__generated__/graphql';

/** @description Health snapshot when the root loader cannot reach openthrottle-server for serverHealth. */
export const ROOT_LOADER_UNREACHABLE_HEALTH: HealthCardFragment = {
  api: 'unreachable',
  database: 'unreachable',
  redis: 'unreachable',
  websocket: 'unreachable',
};

export type RootLoaderFailureKind = 'graphql' | 'transport' | 'unknown';

export interface RootLoaderFailure {
  readonly httpStatus?: number;
  readonly kind: RootLoaderFailureKind;
  readonly message: string;
  readonly step: 'health' | 'user';
}

export interface RootLoaderDiagnostics {
  /** Base URL used server-side for GraphQL (`API_URL_INTERNAL`), for misconfiguration triage. */
  graphQlRequestBaseUrl?: string;
  healthLatencyMs?: number;
  userLatencyMs?: number;
}

/**
 * @description Maps thrown loader errors to a coarse category for UX copy.
 */
export const classifyRootLoaderError = (
  error: unknown,
): RootLoaderFailureKind => {
  // Auth failures (401/403) arrive as a typed GraphqlAuthError from
  // executeGraphqlWithAuth; treat them as transport without scraping the message.
  if (isAuthError(error)) {
    return 'transport';
  }
  const msg =
    error instanceof Error ? error.message : String(error ?? 'unknown');
  if (msg.includes('GraphQL errors:')) {
    return 'graphql';
  }
  if (msg.includes('openthrottle-server GraphQL error')) {
    return 'transport';
  }
  if (error instanceof TypeError) {
    return 'transport';
  }
  if (
    /fetch|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|network/i.test(msg) ||
    /Failed to fetch/i.test(msg)
  ) {
    return 'transport';
  }
  return 'unknown';
};

/**
 * @description Stable string for UI and support bundles; full message may be long.
 */
export const rootLoaderErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error ?? 'Unknown error');
};

/**
 * @description Parses HTTP status from {@link executeGraphql} transport errors, e.g.
 * `openthrottle-server GraphQL error 502: …`.
 */
export const parseHttpStatusFromRootLoaderMessage = (
  message: string,
): number | undefined => {
  const m = /openthrottle-server GraphQL error (\d{3})\s*:/.exec(message);
  if (m?.[1] == null) {
    return undefined;
  }
  const n = Number.parseInt(m[1], 10);
  return Number.isFinite(n) ? n : undefined;
};

/**
 * @description Resolves the HTTP status for a thrown root-loader error. Prefers
 * the typed {@link GraphqlAuthError.httpStatus} (401/403) exposed by
 * `@openthrottle/react-router-graphql`, falling back to message-scraping for
 * non-auth transport errors (e.g. a 502 from `executeGraphql`).
 */
export const httpStatusFromRootLoaderError = (
  error: unknown,
): number | undefined => {
  if (isAuthError(error)) {
    return error.httpStatus;
  }
  return parseHttpStatusFromRootLoaderMessage(rootLoaderErrorMessage(error));
};

/**
 * @description Truncates long GraphQL or stack fragments for the banner.
 */
export const truncateForBanner = (text: string, maxLength: number): string => {
  const t = text.trim();
  if (t.length <= maxLength) {
    return t;
  }
  return `${t.slice(0, maxLength)}…`;
};

/**
 * @description Human-readable label for {@link RootLoaderFailureKind}.
 */
export const rootLoaderFailureKindLabel = (
  kind: RootLoaderFailureKind,
): string => {
  switch (kind) {
    case 'graphql':
      return 'GraphQL error';
    case 'transport':
      return 'Connection or HTTP error';
    default:
      return 'Request failed';
  }
};

/**
 * @description Which root-loader request failed (health vs session), for support and debugging.
 */
export const rootLoaderStepLabel = (
  step: RootLoaderFailure['step'],
): string => {
  switch (step) {
    case 'health':
      return 'Server health check';
    case 'user':
      return 'Current user session';
  }
};
