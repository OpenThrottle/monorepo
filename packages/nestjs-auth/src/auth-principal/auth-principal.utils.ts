import { isRecord } from '@openthrottle/nodejs-utils';

import type { JwtPayload } from '../strategies/jwt.strategy.ts';
import {
  AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
  AUTH_PRINCIPAL_KIND_USER,
} from './auth-principal.constants.ts';
import type {
  AuthPrincipal,
  OAuthPrincipalGrant,
  ServiceAccountAuthPrincipal,
  UserAuthPrincipal,
} from './auth-principal.types.ts';
/**
 * @description Stable subject id for permission lookups (user id or service account id).
 */
export const getAuthPrincipalSub = (principal: AuthPrincipal): string => {
  return principal.sub;
};

/**
 * @description Maps a validated JWT payload to a user {@link AuthPrincipal}.
 */
/**
 * @description Maps a verified service account id to a {@link ServiceAccountAuthPrincipal}.
 */
export const authPrincipalFromServiceAccountId = (
  serviceAccountId: string,
): ServiceAccountAuthPrincipal => {
  return {
    kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
    sub: serviceAccountId,
  };
};

/**
 * @description Maps a verified OAuth access token to the consenting user's principal.
 */
export const authPrincipalFromOAuthGrant = (
  userId: string,
  grant: OAuthPrincipalGrant,
): UserAuthPrincipal => {
  return {
    kind: AUTH_PRINCIPAL_KIND_USER,
    oauth: {
      clientId: grant.clientId,
      grantId: grant.grantId,
      scopes: [...grant.scopes],
    },
    readOnly: false,
    sub: userId,
  };
};

export const authPrincipalFromJwtPayload = (
  payload: JwtPayload,
): UserAuthPrincipal => {
  return {
    kind: AUTH_PRINCIPAL_KIND_USER,
    ...(payload.email !== undefined ? { email: payload.email } : {}),
    ...(payload.exp !== undefined ? { exp: payload.exp } : {}),
    ...(payload.iat !== undefined ? { iat: payload.iat } : {}),
    readOnly: payload.readOnly === true,
    ...(payload.roles !== undefined ? { roles: payload.roles } : {}),
    sub: payload.sub,
  };
};

const parseOptionalStringArray = (
  value: unknown,
): readonly string[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const out: string[] = [];

  for (const item of value) {
    if (typeof item !== 'string') {
      return undefined;
    }

    out.push(item);
  }

  return out;
};

const oauthGrantFromUnknown = (
  value: unknown,
): OAuthPrincipalGrant | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  const { clientId, grantId } = value;
  const scopes = parseOptionalStringArray(value.scopes);
  if (
    typeof clientId !== 'string' ||
    typeof grantId !== 'string' ||
    scopes === undefined
  ) {
    return undefined;
  }
  return { clientId, grantId, scopes };
};

const userPrincipalFromUnknown = (
  userUnknown: Record<string, unknown>,
): UserAuthPrincipal | undefined => {
  const subUnknown = userUnknown.sub;

  if (typeof subUnknown !== 'string') {
    return undefined;
  }

  const emailUnknown = userUnknown.email;
  const expUnknown = userUnknown.exp;
  const iatUnknown = userUnknown.iat;
  const roles = parseOptionalStringArray(userUnknown.roles);
  const oauth = oauthGrantFromUnknown(userUnknown.oauth);

  return {
    kind: AUTH_PRINCIPAL_KIND_USER,
    sub: subUnknown,
    ...(typeof emailUnknown === 'string' ? { email: emailUnknown } : {}),
    ...(typeof expUnknown === 'number' ? { exp: expUnknown } : {}),
    ...(typeof iatUnknown === 'number' ? { iat: iatUnknown } : {}),
    ...(oauth !== undefined ? { oauth } : {}),
    readOnly: userUnknown.readOnly === true,
    ...(roles !== undefined ? { roles } : {}),
  };
};

/**
 * @description Type guard for {@link AuthPrincipal} on `request.user`.
 */
export const isAuthPrincipal = (value: unknown): value is AuthPrincipal => {
  if (!isRecord(value)) {
    return false;
  }

  const kind = value.kind;
  const sub = value.sub;

  if (typeof sub !== 'string') {
    return false;
  }

  if (
    kind !== undefined &&
    kind !== AUTH_PRINCIPAL_KIND_USER &&
    kind !== AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT
  ) {
    return false;
  }

  if (kind === AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT) {
    return true;
  }

  return userPrincipalFromUnknown(value) != null;
};

/**
 * @description Normalizes Passport `request.user` (JWT payload or explicit principal) to {@link AuthPrincipal}.
 */
export const normalizeRequestAuthPrincipal = (
  user: unknown,
): AuthPrincipal | undefined => {
  if (!isRecord(user)) {
    return undefined;
  }

  const kind = user.kind;

  if (
    kind !== undefined &&
    kind !== AUTH_PRINCIPAL_KIND_USER &&
    kind !== AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT
  ) {
    return undefined;
  }

  if (kind === AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT) {
    const sub = user.sub;

    if (typeof sub !== 'string') {
      return undefined;
    }

    return { kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT, sub };
  }

  if (kind === AUTH_PRINCIPAL_KIND_USER) {
    return userPrincipalFromUnknown(user);
  }

  return userPrincipalFromUnknown(user);
};
