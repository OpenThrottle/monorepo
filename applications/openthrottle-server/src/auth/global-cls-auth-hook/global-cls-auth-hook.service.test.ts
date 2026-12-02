/**
 * @description Unit tests for {@link GlobalClsAuthHook}: CLS user from DB + RBAC vs JWT/SA fallback.
 */

import { Test } from '@nestjs/testing';
import {
  AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
  AUTH_PRINCIPAL_KIND_USER,
} from '@openthrottle/nestjs-auth';
import type { GlobalClsStore } from '@openthrottle/nestjs-modules';
import {
  GlobalClsModule,
  globalClsUserFromJwtLike,
} from '@openthrottle/nestjs-modules';
import {
  RolesRepository,
  ServiceAccountsRepository,
  UsersRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  createRolesRepositoryMock,
  createServiceAccountsRepositoryMock,
  createUsersRepositoryMock,
  serviceAccountsFactory,
  usersFactory,
} from '@openthrottle/nestjs-repositories-server/testing';
import { ClsService } from 'nestjs-cls';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GlobalClsAuthHook } from './global-cls-auth-hook.service.ts';

describe('GlobalClsAuthHook', () => {
  let hook: GlobalClsAuthHook;
  /** Same CLS instance {@link GlobalClsModule} augments with `setUser` for {@link GlobalClsAuthHook}. */
  let cls: ClsService<GlobalClsStore>;
  let roles: ReturnType<typeof createRolesRepositoryMock>;
  let serviceAccounts: ReturnType<typeof createServiceAccountsRepositoryMock>;
  let users: ReturnType<typeof createUsersRepositoryMock>;

  beforeEach(async () => {
    roles = createRolesRepositoryMock();
    serviceAccounts = createServiceAccountsRepositoryMock();
    users = createUsersRepositoryMock();

    const moduleRef = await Test.createTestingModule({
      imports: [GlobalClsModule],
      providers: [
        GlobalClsAuthHook,
        { provide: UsersRepository, useValue: users },
        { provide: ServiceAccountsRepository, useValue: serviceAccounts },
        { provide: RolesRepository, useValue: roles },
      ],
    }).compile();

    hook = moduleRef.get(GlobalClsAuthHook);
    cls = moduleRef.get(ClsService<GlobalClsStore>);
  });

  it('sets JWT-only user when no DB row', async () => {
    vi.mocked(users.findOne).mockResolvedValue(null);
    const payload = { email: 'ghost@example.com', sub: 'missing-id' };

    await cls.run(async () => {
      await hook.populateFromJwtPayload(payload);
      expect(cls.get('user')).toEqual(globalClsUserFromJwtLike(payload));
    });

    expect(roles.getPermissionsForUser).not.toHaveBeenCalled();
    expect(roles.findRoleNamesByUserId).not.toHaveBeenCalled();
  });

  it('loads displayName, permissions, roles, and isDeleted from DB when row exists', async () => {
    const userId = '550e8400-e29b-41d4-a716-446655440000';
    vi.mocked(users.findOne).mockResolvedValue(
      usersFactory.build({
        disabledAt: new Date('2020-01-01T00:00:00.000Z'),
        email: 'u@example.com',
        githubUsername: 'octocat',
        id: userId,
      }),
    );
    vi.mocked(roles.getPermissionsForUser).mockResolvedValue(['plans:read']);
    vi.mocked(roles.findRoleNamesByUserId).mockResolvedValue(['admin']);

    await cls.run(async () => {
      await hook.populateFromPrincipal({
        email: 'token@example.com',
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: false,
        sub: userId,
      });

      expect(cls.get('user')).toEqual({
        displayName: 'octocat',
        email: 'u@example.com',
        isDeleted: true,
        permissions: ['plans:read'],
        roles: ['admin'],
        uuid: userId,
      });
    });

    expect(users.findOne).toHaveBeenCalledWith({ where: { id: userId } });
    expect(roles.getPermissionsForUser).toHaveBeenCalledWith(userId);
    expect(roles.findRoleNamesByUserId).toHaveBeenCalledWith(userId);
  });

  it('uses JWT email when DB email is null', async () => {
    const userId = '660e8400-e29b-41d4-a716-446655440001';
    vi.mocked(users.findOne).mockResolvedValue(
      usersFactory.build({
        disabledAt: null,
        email: null,
        githubUsername: 'nobody',
        id: userId,
      }),
    );
    vi.mocked(roles.getPermissionsForUser).mockResolvedValue([]);
    vi.mocked(roles.findRoleNamesByUserId).mockResolvedValue([]);

    await cls.run(async () => {
      await hook.populateFromJwtPayload({
        email: 'from-jwt@example.com',
        sub: userId,
      });

      expect(cls.get('user')?.email).toBe('from-jwt@example.com');
    });
  });

  it('sets minimal CLS user when service account row is missing', async () => {
    const saId = '770e8400-e29b-41d4-a716-446655440002';
    vi.mocked(serviceAccounts.findOne).mockResolvedValue(null);

    await cls.run(async () => {
      await hook.populateFromPrincipal({
        kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
        sub: saId,
      });

      expect(cls.get('user')).toEqual({
        displayName: saId,
        email: '',
        isDeleted: false,
        permissions: undefined,
        roles: [],
        uuid: saId,
      });
    });

    expect(roles.getPermissionsForServiceAccount).not.toHaveBeenCalled();
    expect(roles.findRoleNamesByServiceAccountId).not.toHaveBeenCalled();
  });

  it('loads service account name, permissions, roles, and isDeleted from DB', async () => {
    const saId = '880e8400-e29b-41d4-a716-446655440003';
    vi.mocked(serviceAccounts.findOne).mockResolvedValue(
      serviceAccountsFactory.build({
        description: 'MCP automation',
        disabledAt: null,
        id: saId,
        name: 'openthrottle-mcp',
      }),
    );
    vi.mocked(roles.getPermissionsForServiceAccount).mockResolvedValue([
      'plans:write',
    ]);
    vi.mocked(roles.findRoleNamesByServiceAccountId).mockResolvedValue(['mcp']);

    await cls.run(async () => {
      await hook.populateFromPrincipal({
        kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
        sub: saId,
      });

      expect(cls.get('user')).toEqual({
        displayName: 'openthrottle-mcp',
        email: '',
        isDeleted: false,
        permissions: ['plans:write'],
        roles: ['mcp'],
        uuid: saId,
      });
    });

    expect(roles.getPermissionsForServiceAccount).toHaveBeenCalledWith(saId);
    expect(roles.findRoleNamesByServiceAccountId).toHaveBeenCalledWith(saId);
  });
});
