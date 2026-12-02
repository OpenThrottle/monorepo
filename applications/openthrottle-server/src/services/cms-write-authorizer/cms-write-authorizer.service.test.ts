/**
 * @description Unit tests for CmsWriteAuthorizerService: the cms:write check against
 * database-backed permissions, the refusal of deleted or disabled users, and the writer it returns
 * for users and service accounts.
 */

import { createMock } from '@golevelup/ts-vitest';
import {
  AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
  AUTH_PRINCIPAL_KIND_USER,
} from '@openthrottle/nestjs-auth';
import { PERMISSIONS } from '@openthrottle/nestjs-rbac';
import type {
  RolesRepository,
  UsersRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  createRolesRepositoryMock,
  createUsersRepositoryMock,
  usersFactory,
} from '@openthrottle/nestjs-repositories-server/testing';
import { describe, expect, it } from 'vitest';

import { CmsWriteAuthorizerService } from './cms-write-authorizer.service.ts';

const buildService = (permissions: readonly string[]) => {
  const roles = createRolesRepositoryMock();
  const users = createUsersRepositoryMock();

  roles.getPermissionsForUser.mockResolvedValue([...permissions]);
  roles.getPermissionsForServiceAccount.mockResolvedValue([...permissions]);

  return {
    roles,
    service: new CmsWriteAuthorizerService(
      createMock<RolesRepository>(roles),
      createMock<UsersRepository>(users),
    ),
    users,
  };
};

describe('CmsWriteAuthorizerService', () => {
  describe('when the principal lacks cms:write', () => {
    it('refuses, naming the permission', async () => {
      const { service } = buildService([PERMISSIONS.SETTINGS_WRITE]);

      await expect(
        service.authorize({
          kind: AUTH_PRINCIPAL_KIND_USER,
          readOnly: false,
          sub: 'u1',
        }),
      ).resolves.toEqual({
        ok: false,
        reason: `Missing permission: ${PERMISSIONS.CMS_WRITE}`,
      });
    });
  });

  describe('when a user holds cms:write', () => {
    it('returns a user writer with the email from the users row', async () => {
      const { roles, service, users } = buildService([PERMISSIONS.CMS_WRITE]);

      users.findOne.mockResolvedValue(
        usersFactory.build({ disabledAt: null, email: 'row@example.test' }),
      );

      await expect(
        service.authorize({
          email: 'token@example.test',
          kind: AUTH_PRINCIPAL_KIND_USER,
          readOnly: false,
          sub: 'u1',
        }),
      ).resolves.toEqual({
        ok: true,
        writer: { email: 'row@example.test', kind: 'user', userId: 'u1' },
      });
      expect(roles.getPermissionsForUser).toHaveBeenCalledWith('u1');
    });
  });

  describe('when the user row is gone (soft deleted)', () => {
    it('refuses even though the token still carries a sub', async () => {
      const { service, users } = buildService([PERMISSIONS.CMS_WRITE]);

      users.findOne.mockResolvedValue(null);

      const decision = await service.authorize({
        email: 'token@example.test',
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: false,
        sub: 'u1',
      });

      expect(decision.ok).toBe(false);
    });
  });

  describe('when the user is disabled', () => {
    it('refuses', async () => {
      const { service, users } = buildService([PERMISSIONS.CMS_WRITE]);

      users.findOne.mockResolvedValue(
        usersFactory.build({ disabledAt: new Date('2026-11-01T00:00:00Z') }),
      );

      const decision = await service.authorize({
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: false,
        sub: 'u1',
      });

      expect(decision.ok).toBe(false);
    });
  });

  describe('when the users row has no email', () => {
    it('falls back to the token email', async () => {
      const { service, users } = buildService([PERMISSIONS.CMS_WRITE]);

      users.findOne.mockResolvedValue(
        usersFactory.build({ disabledAt: null, email: null }),
      );

      await expect(
        service.authorize({
          email: 'token@example.test',
          kind: AUTH_PRINCIPAL_KIND_USER,
          readOnly: false,
          sub: 'u1',
        }),
      ).resolves.toEqual({
        ok: true,
        writer: { email: 'token@example.test', kind: 'user', userId: 'u1' },
      });
    });
  });

  describe('when a service account holds cms:write', () => {
    it('returns a service-account writer without looking up a user', async () => {
      const { service, users } = buildService([PERMISSIONS.CMS_WRITE]);

      await expect(
        service.authorize({
          kind: AUTH_PRINCIPAL_KIND_SERVICE_ACCOUNT,
          sub: 'sa1',
        }),
      ).resolves.toEqual({
        ok: true,
        writer: { kind: 'service-account', serviceAccountId: 'sa1' },
      });
      expect(users.findOne).not.toHaveBeenCalled();
    });
  });
});
