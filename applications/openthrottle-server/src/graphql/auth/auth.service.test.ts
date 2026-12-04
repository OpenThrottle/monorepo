/**
 * @description Unit tests for AuthService: JWT issuance (login + subscription token),
 * signout acknowledgement, and registration (conflict, username derivation, token issuance).
 */

import { createMock } from '@golevelup/ts-vitest';
import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { JwtPayload } from '@openthrottle/nestjs-auth';
import { authPrincipalFromJwtPayload } from '@openthrottle/nestjs-auth';
import { ROLES } from '@openthrottle/nestjs-rbac';
import {
  RolesRepository,
  UsersRepository,
  validatePassword,
} from '@openthrottle/nestjs-repositories-server';
import type { UsersRepositoryMock } from '@openthrottle/nestjs-repositories-server/testing';
import {
  createUsersRepositoryMock,
  usersFactory,
} from '@openthrottle/nestjs-repositories-server/testing';
import { GraphQLError } from 'graphql';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { AuthService } from './auth.service.ts';

const mockUser = usersFactory.build({
  createdAt: new Date('2026-02-02T10:00:00.000Z'),
  disabledAt: null,
  email: 'user@example.com',
  githubUsername: 'visormatt',
  id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  updatedAt: new Date('2026-02-02T10:00:00.000Z'),
});

describe('AuthService', () => {
  let service: AuthService;
  let configService: ConfigService;
  let jwtService: JwtService;
  let roles: RolesRepository;
  let users: UsersRepositoryMock;

  beforeEach(async () => {
    users = createUsersRepositoryMock();
    roles = createMock<RolesRepository>({
      findRoleNamesByUserId: vi.fn().mockResolvedValue([]),
    });
    const app = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: ConfigService,
          useValue: createMock<ConfigService>({ get: vi.fn() }),
        },
        {
          provide: JwtService,
          useValue: createMock<JwtService>({ sign: vi.fn() }),
        },
        { provide: RolesRepository, useValue: roles },
        { provide: UsersRepository, useValue: users },
      ],
    }).compile();

    service = app.get<AuthService>(AuthService);
    configService = app.get<ConfigService>(ConfigService);
    jwtService = app.get<JwtService>(JwtService);
  });

  describe('login', () => {
    test('signs a token with issuer + 24h expiry when JWT_ISSUER is set', async () => {
      vi.mocked(configService.get).mockReturnValue('openthrottle');
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');

      const result = await service.login(mockUser);

      expect(jwtService.sign).toHaveBeenCalledWith(
        { email: mockUser.email, sub: mockUser.id },
        { expiresIn: '24h', issuer: 'openthrottle' },
      );
      expect(result).toEqual({ accessToken: 'signed-jwt' });
    });

    test('omits issuer from sign options when JWT_ISSUER is unset', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');

      await service.login(mockUser);

      expect(jwtService.sign).toHaveBeenCalledWith(
        { email: mockUser.email, sub: mockUser.id },
        { expiresIn: '24h' },
      );
    });

    test('adds the readOnly claim for a user holding the read-only role', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      vi.mocked(roles.findRoleNamesByUserId).mockResolvedValue([
        ROLES.VIEWER,
        ROLES.READ_ONLY,
      ]);

      await service.login(mockUser);

      expect(roles.findRoleNamesByUserId).toHaveBeenCalledWith(mockUser.id);
      expect(jwtService.sign).toHaveBeenCalledWith(
        { email: mockUser.email, readOnly: true, sub: mockUser.id },
        { expiresIn: '24h' },
      );
    });

    test('leaves the readOnly claim off for every other role, admin included', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      vi.mocked(roles.findRoleNamesByUserId).mockResolvedValue([
        ROLES.ADMIN,
        ROLES.USER,
        ROLES.VIEWER,
      ]);

      await service.login(mockUser);

      expect(jwtService.sign).toHaveBeenCalledWith(
        { email: mockUser.email, sub: mockUser.id },
        { expiresIn: '24h' },
      );
    });

    test('passes undefined email in the payload when the user has no email', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');

      await service.login({ ...mockUser, email: null });

      expect(jwtService.sign).toHaveBeenCalledWith(
        { email: undefined, sub: mockUser.id },
        { expiresIn: '24h' },
      );
    });
  });

  describe('signout', () => {
    test('acknowledges with success true', async () => {
      await expect(service.signout()).resolves.toEqual({ success: true });
    });
  });

  describe('signSubscriptionToken', () => {
    test('signs a short-lived token with issuer when JWT_ISSUER is set', () => {
      vi.mocked(configService.get).mockReturnValue('openthrottle');
      vi.mocked(jwtService.sign).mockReturnValue('sub-jwt');

      const token = service.signSubscriptionToken(mockUser.id);

      expect(jwtService.sign).toHaveBeenCalledWith(
        { sub: mockUser.id },
        { expiresIn: '5m', issuer: 'openthrottle' },
      );
      expect(token).toBe('sub-jwt');
    });

    test('omits issuer when JWT_ISSUER is unset', () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('sub-jwt');

      service.signSubscriptionToken(mockUser.id);

      expect(jwtService.sign).toHaveBeenCalledWith(
        { sub: mockUser.id },
        { expiresIn: '5m' },
      );
    });
  });

  describe('register', () => {
    test('throws ConflictException when the email is already registered', async () => {
      users.findByEmail.mockResolvedValue(mockUser);

      await expect(
        service.register({ email: mockUser.email ?? '', password: 'secret' }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(users.create).not.toHaveBeenCalled();
    });

    test('creates a user, stores a bcrypt hash of the password, and returns id/email/token', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue(mockUser);

      const result = await service.register({
        email: mockUser.email ?? '',
        githubUsername: 'visormatt',
        password: 'secret',
      });

      expect(users.create).toHaveBeenCalledTimes(1);
      const createArg = users.create.mock.calls[0]?.[0];
      if (createArg === undefined) {
        throw new Error('users.create was not called');
      }
      expect(createArg.email).toBe(mockUser.email);
      expect(createArg.passwordHash).not.toBe('secret');
      await expect(
        validatePassword('secret', createArg.passwordHash ?? ''),
      ).resolves.toBe(true);
      expect(createArg.githubUsername).toMatch(/^visormatt-[0-9a-f]{8}$/);

      expect(result).toEqual({
        accessToken: 'signed-jwt',
        email: mockUser.email,
        id: mockUser.id,
      });
    });

    test('derives the github username base from the email local part when none is provided', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue(mockUser);

      await service.register({ email: 'jane.doe@example.com', password: 'pw' });

      const createArg = users.create.mock.calls[0]?.[0];
      if (createArg === undefined) {
        throw new Error('users.create was not called');
      }
      expect(createArg.githubUsername).toMatch(/^jane\.doe-[0-9a-f]{8}$/);
    });

    test('falls back to the literal "user" base when email local part is empty', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue(mockUser);

      await service.register({ email: '@example.com', password: 'pw' });

      const createArg = users.create.mock.calls[0]?.[0];
      if (createArg === undefined) {
        throw new Error('users.create was not called');
      }
      expect(createArg.githubUsername).toMatch(/^user-[0-9a-f]{8}$/);
    });

    test('uses the input email in the result when the created user has no email', async () => {
      vi.mocked(configService.get).mockReturnValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue({
        ...mockUser,
        email: null,
      });

      const result = await service.register({
        email: 'fallback@example.com',
        password: 'pw',
      });

      expect(result.email).toBe('fallback@example.com');
    });
  });

  describe('register gate', () => {
    const withConfig = (values: Readonly<Record<string, string>>): void => {
      vi.mocked(configService.get).mockImplementation((key: string) => {
        return values[key];
      });
    };

    const registerInput = { email: 'new@example.com', password: 'pw' };

    test('rejects registration in production when the flag is unset', async () => {
      withConfig({ NODE_ENV: 'production' });

      const error = await service
        .register(registerInput)
        .catch((e: unknown) => {
          return e;
        });

      expect(error).toBeInstanceOf(GraphQLError);
      if (!(error instanceof GraphQLError)) {
        throw new Error('expected a GraphQLError');
      }
      expect(error.extensions).toEqual({
        code: 'FORBIDDEN',
        reason: 'REGISTRATION_DISABLED',
      });
      expect(users.findByEmail).not.toHaveBeenCalled();
      expect(users.create).not.toHaveBeenCalled();
    });

    test('rejects registration anywhere when the flag is false', async () => {
      withConfig({
        NODE_ENV: 'development',
        OPENTHROTTLE_REGISTRATION_ENABLED: 'false',
      });

      await expect(service.register(registerInput)).rejects.toBeInstanceOf(
        GraphQLError,
      );
      expect(users.create).not.toHaveBeenCalled();
    });

    test('allows registration in production when the flag is true', async () => {
      withConfig({
        NODE_ENV: 'production',
        OPENTHROTTLE_REGISTRATION_ENABLED: ' TRUE ',
      });
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue(mockUser);

      await expect(service.register(registerInput)).resolves.toMatchObject({
        accessToken: 'signed-jwt',
      });
    });

    test('allows registration outside production by default', async () => {
      withConfig({ NODE_ENV: 'development' });
      vi.mocked(jwtService.sign).mockReturnValue('signed-jwt');
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue(mockUser);

      await expect(service.register(registerInput)).resolves.toMatchObject({
        id: mockUser.id,
      });
    });
  });

  describe('login token for a read-only user, signed for real', () => {
    test('verifies to a principal the global auth guard treats as read-only', async () => {
      const realJwt = new JwtService({ secret: 'x'.repeat(32) });
      const realService = new AuthService(
        createMock<ConfigService>({ get: vi.fn().mockReturnValue(undefined) }),
        realJwt,
        createMock<RolesRepository>({
          findRoleNamesByUserId: vi.fn().mockResolvedValue([ROLES.READ_ONLY]),
        }),
        createMock<UsersRepository>(),
      );

      const { accessToken } = await realService.login(mockUser);
      const principal = authPrincipalFromJwtPayload(
        realJwt.verify<JwtPayload>(accessToken),
      );

      expect(principal).toMatchObject({ readOnly: true, sub: mockUser.id });
    });
  });
});
