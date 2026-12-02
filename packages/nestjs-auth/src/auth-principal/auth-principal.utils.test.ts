import { describe, expect, it } from 'vitest';

import {
  AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
  AUTH_PRINCIPAL_KIND_USER,
} from './auth-principal.constants.ts';
import {
  authPrincipalFromJwtPayload,
  authPrincipalFromOAuthGrant,
  authPrincipalFromServiceAccountId,
  getAuthPrincipalSub,
  isAuthPrincipal,
  normalizeRequestAuthPrincipal,
} from './auth-principal.utils.ts';

describe('authPrincipalFromServiceAccountId', () => {
  it('maps service account id to service_account principal', () => {
    expect(authPrincipalFromServiceAccountId('sa-uuid')).toEqual({
      kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
      sub: 'sa-uuid',
    });
  });
});

describe('authPrincipalFromJwtPayload', () => {
  it('maps JWT payload to user principal', () => {
    expect(
      authPrincipalFromJwtPayload({
        email: 'a@b.com',
        roles: ['admin'],
        sub: 'user-1',
      }),
    ).toEqual({
      email: 'a@b.com',
      kind: AUTH_PRINCIPAL_KIND_USER,
      readOnly: false,
      roles: ['admin'],
      sub: 'user-1',
    });
  });
});

describe('normalizeRequestAuthPrincipal', () => {
  it('accepts legacy JWT payload without kind', () => {
    expect(
      normalizeRequestAuthPrincipal({ email: 'x@y.z', sub: 'legacy' }),
    ).toEqual({
      email: 'x@y.z',
      kind: AUTH_PRINCIPAL_KIND_USER,
      readOnly: false,
      sub: 'legacy',
    });
  });

  it('accepts explicit user principal', () => {
    expect(
      normalizeRequestAuthPrincipal({
        kind: AUTH_PRINCIPAL_KIND_USER,
        sub: 'u-2',
      }),
    ).toEqual({
      kind: AUTH_PRINCIPAL_KIND_USER,
      readOnly: false,
      sub: 'u-2',
    });
  });

  it('accepts service account principal', () => {
    expect(
      normalizeRequestAuthPrincipal({
        kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
        sub: 'sa-1',
      }),
    ).toEqual({
      kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
      sub: 'sa-1',
    });
  });

  it('returns undefined for invalid shapes', () => {
    expect(normalizeRequestAuthPrincipal(null)).toBeUndefined();
    expect(normalizeRequestAuthPrincipal({})).toBeUndefined();
    expect(
      normalizeRequestAuthPrincipal({ kind: 'other', sub: 'x' }),
    ).toBeUndefined();
  });
});

describe('isAuthPrincipal', () => {
  it('narrows service account principals', () => {
    const principal = {
      kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
      sub: 'sa-9',
    };
    expect(isAuthPrincipal(principal)).toBe(true);
    if (isAuthPrincipal(principal)) {
      expect(getAuthPrincipalSub(principal)).toBe('sa-9');
    }
  });
});

describe('authPrincipalFromOAuthGrant', () => {
  const grant = {
    clientId: 'ot_client_x',
    grantId: 'g-1',
    scopes: ['mcp:read'],
  };

  it('maps to the consenting user with the grant attached', () => {
    expect(authPrincipalFromOAuthGrant('u-1', grant)).toEqual({
      kind: AUTH_PRINCIPAL_KIND_USER,
      oauth: grant,
      readOnly: false,
      sub: 'u-1',
    });
  });

  it('survives request normalization, so @CurrentUser() still sees the grant', () => {
    expect(
      normalizeRequestAuthPrincipal(authPrincipalFromOAuthGrant('u-1', grant)),
    ).toEqual({
      kind: AUTH_PRINCIPAL_KIND_USER,
      oauth: grant,
      readOnly: false,
      sub: 'u-1',
    });
  });

  it('drops a malformed oauth member during normalization', () => {
    expect(
      normalizeRequestAuthPrincipal({
        kind: AUTH_PRINCIPAL_KIND_USER,
        oauth: { grantId: 'g-1' },
        sub: 'u-1',
      }),
    ).toEqual({
      kind: AUTH_PRINCIPAL_KIND_USER,
      readOnly: false,
      sub: 'u-1',
    });
  });

  it('carries the read-only JWT claim into the principal; anything but exactly true is false', () => {
    expect(authPrincipalFromJwtPayload({ readOnly: true, sub: 'u-1' })).toEqual(
      {
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: true,
        sub: 'u-1',
      },
    );
    expect(
      normalizeRequestAuthPrincipal({ readOnly: true, sub: 'u-1' }),
    ).toMatchObject({ readOnly: true });
    expect(authPrincipalFromJwtPayload({ sub: 'u-1' })).toMatchObject({
      readOnly: false,
    });
    expect(
      normalizeRequestAuthPrincipal({ readOnly: 'yes', sub: 'u-1' }),
    ).toMatchObject({ readOnly: false });
  });
});
