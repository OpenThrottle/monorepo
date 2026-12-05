/**
 * @description Signs JWTs for login and handles registration. Uses same secret/issuer as JwtStrategy so tokens are valid for API auth.
 * Credential validation is done by LocalStrategy; this service only signs for an already-validated user.
 */

import { randomUUID } from 'node:crypto';

import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ROLES } from '@openthrottle/nestjs-rbac';
import type { User } from '@openthrottle/nestjs-repositories-server';
import {
  hashPassword,
  RolesRepository,
  UsersRepository,
} from '@openthrottle/nestjs-repositories-server';
import { GraphQLError } from 'graphql';

import type { RegisterInput } from './register.input.ts';
import type { RegisterResultObject } from './register-result.object.ts';

const DEFAULT_EXPIRES_IN = '24h';
/** @description Short-lived: the subscription token only guards the graphql-ws handshake. */
const SUBSCRIPTION_TOKEN_EXPIRES_IN = '5m';

@Injectable()
export class AuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly rolesRepository: RolesRepository,
    private readonly usersRepository: UsersRepository,
  ) {}

  /**
   * @description Issue a JWT for a validated user. Call after AuthGuard('local') has set request.user.
   * A user holding the `read-only` role gets the `readOnly` claim, so `GlobalAuthGuard` refuses
   * every write made with the token (`READ_ONLY_CREDENTIAL`), whatever other roles they hold.
   */
  async login(user: User): Promise<{ accessToken: string }> {
    const issuer = this.configService.get<string>('JWT_ISSUER');
    const roleNames = await this.rolesRepository.findRoleNamesByUserId(user.id);
    const readOnly = roleNames.includes(ROLES.READ_ONLY);
    const payload = {
      email: user.email ?? undefined,
      ...(readOnly ? { readOnly: true } : {}),
      sub: user.id,
    };
    const options: JwtSignOptions = issuer
      ? { expiresIn: DEFAULT_EXPIRES_IN, issuer }
      : { expiresIn: DEFAULT_EXPIRES_IN };

    const accessToken = this.jwtService.sign(payload, options);
    return { accessToken };
  }

  /**
   * @description Acknowledge signout. Client is responsible for clearing the auth cookie; this mutation allows the client to call the API for consistency and future server-side cleanup (e.g. token invalidation).
   */
  async signout(): Promise<{ success: boolean }> {
    return { success: true };
  }

  /**
   * @description Issue a short-lived JWT (sub = userId) for authenticating a
   * graphql-ws subscription connection. Same secret/issuer as the API token, so
   * the server's onConnect verifies it identically; the browser fetches a fresh
   * one per (re)connect, so a short TTL is safe.
   */
  signSubscriptionToken(userId: string): string {
    const issuer = this.configService.get<string>('JWT_ISSUER');
    const options: JwtSignOptions = issuer
      ? { expiresIn: SUBSCRIPTION_TOKEN_EXPIRES_IN, issuer }
      : { expiresIn: SUBSCRIPTION_TOKEN_EXPIRES_IN };

    return this.jwtService.sign({ sub: userId }, options);
  }

  /**
   * @description Create a new user and return id, email, and a JWT so the client can stay logged in.
   * @throws ConflictException if email is already registered
   */
  async register(input: RegisterInput): Promise<RegisterResultObject> {
    if (!this.isRegistrationEnabled()) {
      throw new GraphQLError('Registration is disabled on this server', {
        extensions: { code: 'FORBIDDEN', reason: 'REGISTRATION_DISABLED' },
      });
    }

    const existing = await this.usersRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const base =
      input.githubUsername?.trim() ||
      input.email.replace(/@.*/, '').trim() ||
      'user';

    const githubUsername = `${base}-${randomUUID().slice(0, 8)}`;
    const passwordHash = await hashPassword(input.password);
    const user = await this.usersRepository.create({
      email: input.email,
      githubUsername,
      passwordHash,
    });

    const { accessToken } = await this.login(user);

    return {
      accessToken,
      email: user.email ?? input.email,
      id: user.id,
    };
  }

  /**
   * @description Open self-registration mints a JWT for anyone who can reach
   * GraphQL, and most mutations are authenticated-only (Path A, ADR
   * 18e16dfc). So it is on by default only outside production; production
   * needs an explicit `OPENTHROTTLE_REGISTRATION_ENABLED=true`, and any
   * environment can turn it off with `false`.
   */
  private isRegistrationEnabled(): boolean {
    const flag = this.configService
      .get<string>('OPENTHROTTLE_REGISTRATION_ENABLED')
      ?.trim()
      .toLowerCase();

    if (flag === 'true') {
      return true;
    }

    if (flag === 'false') {
      return false;
    }

    return this.configService.get<string>('NODE_ENV') !== 'production';
  }
}
