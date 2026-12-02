import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { buildJwtModuleOptions } from '../../graphql/auth/auth.utils.ts';
import { ReadOnlyTokenService } from './read-only-token.service.ts';

/**
 * @description Wiring for {@link ReadOnlyTokenService}: a `JwtModule` built from the same options
 * as the login module, so a token signed here verifies in `JwtStrategy`. No resolvers, so
 * importing it never changes the GraphQL schema.
 */
@Module({
  exports: [ReadOnlyTokenService],
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: buildJwtModuleOptions,
    }),
  ],
  providers: [ReadOnlyTokenService],
})
export class ReadOnlyTokenModule {}
