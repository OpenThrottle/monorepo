import { describe, expect, it } from 'vitest';

import { PERMISSIONS, ROLE_PERMISSIONS, ROLES } from './roles.constants.ts';
import { roleHasPermission } from './roles.utils.ts';

describe('roles', () => {
  describe('ROLE_PERMISSIONS', () => {
    it('admin has every defined permission (full superset, no drift)', () => {
      const adminPerms = ROLE_PERMISSIONS[ROLES.ADMIN];
      const allPermissions = Object.values(PERMISSIONS);

      for (const permission of allPermissions) {
        expect(adminPerms).toContain(permission);
      }

      // Guards against a new permission being added without admin picking it up.
      expect([...adminPerms].sort()).toEqual([...allPermissions].sort());
    });

    it('user can read and edit workspace settings', () => {
      const userPerms = ROLE_PERMISSIONS[ROLES.USER];
      expect(userPerms).toContain(PERMISSIONS.SETTINGS_READ);
      expect(userPerms).toContain(PERMISSIONS.SETTINGS_WRITE);
      expect(userPerms).toContain(PERMISSIONS.USERS_READ);
      expect(userPerms).not.toContain(PERMISSIONS.USERS_WRITE);
    });

    it('viewer has same read permissions as user', () => {
      const viewerPerms = ROLE_PERMISSIONS[ROLES.VIEWER];
      expect(viewerPerms).toContain(PERMISSIONS.SETTINGS_READ);
      expect(viewerPerms).toContain(PERMISSIONS.USERS_READ);
      expect(viewerPerms).not.toContain(PERMISSIONS.USERS_WRITE);
    });

    it('admin has both flags permissions; user and viewer are read-only', () => {
      expect(ROLE_PERMISSIONS[ROLES.ADMIN]).toContain(PERMISSIONS.FLAGS_READ);
      expect(ROLE_PERMISSIONS[ROLES.ADMIN]).toContain(PERMISSIONS.FLAGS_WRITE);
      expect(ROLE_PERMISSIONS[ROLES.USER]).toContain(PERMISSIONS.FLAGS_READ);
      expect(ROLE_PERMISSIONS[ROLES.USER]).not.toContain(
        PERMISSIONS.FLAGS_WRITE,
      );
      expect(ROLE_PERMISSIONS[ROLES.VIEWER]).toContain(PERMISSIONS.FLAGS_READ);
      expect(ROLE_PERMISSIONS[ROLES.VIEWER]).not.toContain(
        PERMISSIONS.FLAGS_WRITE,
      );
    });

    it('blog:write is admin-only: no other built-in role holds it', () => {
      expect(ROLE_PERMISSIONS[ROLES.ADMIN]).toContain(PERMISSIONS.BLOG_WRITE);
      for (const role of [
        ROLES.USER,
        ROLES.VIEWER,
        ROLES.MCP,
        ROLES.PLAN_RUNNER,
      ] as const) {
        expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.BLOG_WRITE);
      }
    });

    it('cms:write is admin-only: no other built-in role holds it', () => {
      expect(ROLE_PERMISSIONS[ROLES.ADMIN]).toContain(PERMISSIONS.CMS_WRITE);
      for (const role of [
        ROLES.USER,
        ROLES.VIEWER,
        ROLES.MCP,
        ROLES.PLAN_RUNNER,
      ] as const) {
        expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.CMS_WRITE);
      }
    });

    it('blog:draft is held by admin and mcp only', () => {
      expect(ROLE_PERMISSIONS[ROLES.ADMIN]).toContain(PERMISSIONS.BLOG_DRAFT);
      expect(ROLE_PERMISSIONS[ROLES.MCP]).toContain(PERMISSIONS.BLOG_DRAFT);
      for (const role of [
        ROLES.USER,
        ROLES.VIEWER,
        ROLES.PLAN_RUNNER,
      ] as const) {
        expect(ROLE_PERMISSIONS[role]).not.toContain(PERMISSIONS.BLOG_DRAFT);
      }
    });

    it('code:read is held by every role but plan-runner', () => {
      for (const role of [
        ROLES.ADMIN,
        ROLES.MCP,
        ROLES.USER,
        ROLES.VIEWER,
      ] as const) {
        expect(ROLE_PERMISSIONS[role]).toContain(PERMISSIONS.CODE_READ);
      }
      expect(ROLE_PERMISSIONS[ROLES.PLAN_RUNNER]).not.toContain(
        PERMISSIONS.CODE_READ,
      );
    });

    it('schedules:write is held by admin, mcp and user; viewer only reads', () => {
      for (const role of [ROLES.ADMIN, ROLES.MCP, ROLES.USER] as const) {
        expect(ROLE_PERMISSIONS[role]).toContain(PERMISSIONS.SCHEDULES_READ);
        expect(ROLE_PERMISSIONS[role]).toContain(PERMISSIONS.SCHEDULES_WRITE);
      }
      expect(ROLE_PERMISSIONS[ROLES.VIEWER]).toContain(
        PERMISSIONS.SCHEDULES_READ,
      );
      expect(ROLE_PERMISSIONS[ROLES.VIEWER]).not.toContain(
        PERMISSIONS.SCHEDULES_WRITE,
      );
      expect(ROLE_PERMISSIONS[ROLES.PLAN_RUNNER]).not.toContain(
        PERMISSIONS.SCHEDULES_READ,
      );
    });

    it('mcp has blog draft, code read, plans and schedules read/write only', () => {
      const perms = ROLE_PERMISSIONS[ROLES.MCP];
      expect(perms).toEqual([
        PERMISSIONS.BLOG_DRAFT,
        PERMISSIONS.CODE_READ,
        PERMISSIONS.PLANS_READ,
        PERMISSIONS.PLANS_WRITE,
        PERMISSIONS.SCHEDULES_READ,
        PERMISSIONS.SCHEDULES_WRITE,
      ]);
      expect(perms).not.toContain(PERMISSIONS.SETTINGS_READ);
      expect(perms).not.toContain(PERMISSIONS.SETTINGS_WRITE);
      expect(perms).not.toContain(PERMISSIONS.USERS_WRITE);
    });

    it('read-only holds every read permission and no other', () => {
      const reads = Object.values(PERMISSIONS).filter((permission) => {
        return permission.endsWith(':read');
      });

      expect([...ROLE_PERMISSIONS[ROLES.READ_ONLY]].sort()).toEqual(
        [...reads].sort(),
      );
    });

    it('plan-runner has plans read/write only', () => {
      const perms = ROLE_PERMISSIONS[ROLES.PLAN_RUNNER];
      expect(perms).toEqual([PERMISSIONS.PLANS_READ, PERMISSIONS.PLANS_WRITE]);
      expect(perms).not.toContain(PERMISSIONS.USERS_WRITE);
    });
  });

  describe('roleHasPermission', () => {
    it('returns true when role has permission', () => {
      expect(roleHasPermission(ROLES.ADMIN, PERMISSIONS.USERS_WRITE)).toBe(
        true,
      );
      expect(roleHasPermission(ROLES.USER, PERMISSIONS.USERS_READ)).toBe(true);
      expect(roleHasPermission(ROLES.VIEWER, PERMISSIONS.SETTINGS_READ)).toBe(
        true,
      );
      expect(roleHasPermission(ROLES.ADMIN, PERMISSIONS.FLAGS_WRITE)).toBe(
        true,
      );
      expect(roleHasPermission(ROLES.VIEWER, PERMISSIONS.FLAGS_READ)).toBe(
        true,
      );
    });

    it('returns false when role does not have permission', () => {
      expect(roleHasPermission(ROLES.USER, PERMISSIONS.USERS_WRITE)).toBe(
        false,
      );
      expect(roleHasPermission(ROLES.USER, PERMISSIONS.SETTINGS_WRITE)).toBe(
        true,
      );
      expect(roleHasPermission(ROLES.VIEWER, PERMISSIONS.SETTINGS_WRITE)).toBe(
        false,
      );
      expect(roleHasPermission(ROLES.VIEWER, PERMISSIONS.FLAGS_WRITE)).toBe(
        false,
      );
      expect(roleHasPermission(ROLES.MCP, PERMISSIONS.FLAGS_READ)).toBe(false);
    });

    it('uses custom mapping when provided', () => {
      const customMapping = {
        [ROLES.ADMIN]: [PERMISSIONS.USERS_READ] as const,
        [ROLES.MCP]: [] as const,
        [ROLES.USER]: [PERMISSIONS.USERS_READ] as const,
        [ROLES.VIEWER]: [] as const,
        [ROLES.PLAN_RUNNER]: [] as const,
        [ROLES.READ_ONLY]: [] as const,
      };
      expect(
        roleHasPermission(ROLES.ADMIN, PERMISSIONS.USERS_WRITE, customMapping),
      ).toBe(false);
      expect(
        roleHasPermission(ROLES.VIEWER, PERMISSIONS.USERS_READ, customMapping),
      ).toBe(false);
    });
  });
});
