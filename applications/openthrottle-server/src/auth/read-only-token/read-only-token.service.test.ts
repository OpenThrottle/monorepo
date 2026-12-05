import { JwtService } from '@nestjs/jwt';
import { authPrincipalFromJwtPayload } from '@openthrottle/nestjs-auth';
import { describe, expect, it } from 'vitest';

import { ReadOnlyTokenService } from './read-only-token.service.ts';

const jwtService = new JwtService({
  secret: 'a-test-secret-that-is-at-least-32-bytes-long',
  signOptions: { algorithm: 'HS256' },
});

describe('ReadOnlyTokenService', () => {
  it('signs a token for the user that carries the readOnly claim', () => {
    const token = new ReadOnlyTokenService(jwtService).sign('user-1');
    const payload = jwtService.verify(token);

    expect(payload).toMatchObject({ readOnly: true, sub: 'user-1' });
    expect(authPrincipalFromJwtPayload(payload)).toMatchObject({
      readOnly: true,
      sub: 'user-1',
    });
  });

  it('expires the token within the run window', () => {
    const payload = jwtService.verify(
      new ReadOnlyTokenService(jwtService).sign('user-1'),
    );

    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
  });
});
