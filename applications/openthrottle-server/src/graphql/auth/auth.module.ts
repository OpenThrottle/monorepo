/**
 * @description GraphQL module for auth: login mutation (public). Uses JwtModule to sign tokens compatible with NestjsAuthModule JWT strategy. LocalStrategy validates email/password against OpenThrottle users.
 */

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { LoggerModule } from '@openthrottle/nestjs-modules';
import {
  RolesModule,
  UsersModule,
} from '@openthrottle/nestjs-repositories-server';

import { AuthResolver } from './auth.resolver.ts';
import { AuthService } from './auth.service.ts';
import { buildJwtModuleOptions } from './auth.utils.ts';
import { GqlLocalAuthGuard } from './guards/gql-local-auth.guard.ts';
import { GqlLocalCredentialsGuard } from './guards/gql-local-credentials.guard.ts';
import { LocalStrategy } from './strategies/local.strategy.ts';
import { SubscriptionTokenResolver } from './subscription-token/subscription-token.resolver.ts';

@Module({
  imports: [
    RolesModule,
    UsersModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: buildJwtModuleOptions,
    }),
    LoggerModule,
    // `.register({})` and not a bare `PassportModule`: only the dynamic form
    // provides `AuthModuleOptions`, which `AuthGuard()` — and therefore the
    // `GqlLocalAuthGuard` below — takes as its first constructor argument.
    // NestJS 12 instantiates that guard eagerly because it is listed in
    // `providers`, so a bare import fails bootstrap outright with
    // "Nest can't resolve dependencies of the GqlLocalAuthGuard (?)".
    // `{}` is correct here: both guards name their strategy explicitly, so
    // there is no `defaultStrategy` to set (contrast nestjs-auth, which
    // registers `{ defaultStrategy: 'jwt' }`).
    PassportModule.register({}),
  ],
  providers: [
    AuthResolver,
    AuthService,
    GqlLocalAuthGuard,
    GqlLocalCredentialsGuard,
    LocalStrategy,
    SubscriptionTokenResolver,
  ],
})
export class AuthGraphqlModule {}
