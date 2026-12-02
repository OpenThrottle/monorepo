/**
 * @description Mints the read-only OT credential the OT Loop worker's OT MCP authenticates with
 * (docs/workflows/ot-loop-job.md § 2, Prevention).
 */

import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

/** @description How long a read-only token lives: long enough to cover a run, short enough to lapse after it. */
const READ_ONLY_TOKEN_EXPIRES_IN = '8h';

@Injectable()
export class ReadOnlyTokenService {
  constructor(private readonly jwtService: JwtService) {}

  /**
   * @description A JWT for `userId` (the run's actor) carrying `readOnly: true`. It is signed
   * with the server's existing JWT secret, issuer and audience, so it authenticates like the
   * user's own login token; `GlobalAuthGuard` then refuses every GraphQL mutation and non-GET
   * REST call made with it (`READ_ONLY_CREDENTIAL`). Queries run with the user's own permissions.
   */
  sign(userId: string): string {
    return this.jwtService.sign(
      { readOnly: true, sub: userId },
      { expiresIn: READ_ONLY_TOKEN_EXPIRES_IN },
    );
  }
}
