/**
 * @description Unit tests for RolloutResolver: service delegation, typed
 * create/update mapping, evaluated response shape, public evaluateFeatureFlags
 * (anon + auth), and @Permissions gating (FLAGS_READ for admin reads /
 * deprecated myFeatureFlags, FLAGS_WRITE for mutations; evaluateFeatureFlags
 * has no FLAGS_READ).
 */

import { createMock } from '@golevelup/ts-vitest';
import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AuthPrincipal } from '@openthrottle/nestjs-auth';
import { AUTH_PRINCIPAL_KIND_USER } from '@openthrottle/nestjs-auth';
import { LoggerService } from '@openthrottle/nestjs-modules';
import { PERMISSIONS, PERMISSIONS_KEY } from '@openthrottle/nestjs-rbac';
import { RolesRepository } from '@openthrottle/nestjs-repositories-server';
import { createRolesRepositoryMock } from '@openthrottle/nestjs-repositories-server/testing';
import type { RolloutFlag } from '@openthrottle/nestjs-rollout';
import {
  ROLLOUT_BOOLEAN_DEFAULT_FALLTHROUGH,
  ROLLOUT_BOOLEAN_DEFAULT_VARIATIONS,
  ROLLOUT_EVALUATION_REASON,
  ROLLOUT_FLAG_KIND,
  RolloutService,
} from '@openthrottle/nestjs-rollout';
import { beforeAll, describe, expect, test, vi } from 'vitest';

import { GqlPermissionsGuard } from '../../guards/gql-permissions.guard.ts';
import { ROLLOUT_DEGRADED_ANONYMOUS_SUB } from './rollout.constants.ts';
import { RolloutResolver } from './rollout.resolver.ts';

const FIXED_NOW = new Date('2026-01-15T12:00:00.000Z');

const ANONYMOUS_ID = '01a1f71f-0a23-7a90-8d99-db6b6c205d95';

const flag: RolloutFlag = {
  createdAt: new Date(FIXED_NOW),
  description: null,
  enabled: true,
  fallthrough: ROLLOUT_BOOLEAN_DEFAULT_FALLTHROUGH,
  id: 'flag-1',
  key: 'new-dashboard',
  kind: ROLLOUT_FLAG_KIND.BOOLEAN,
  offVariation: 0,
  targetRoles: [],
  updatedAt: new Date(FIXED_NOW),
  variations: ROLLOUT_BOOLEAN_DEFAULT_VARIATIONS,
};

const stringFlag: RolloutFlag = {
  ...flag,
  fallthrough: {
    variations: [
      { variation: 0, weight: 90 },
      { variation: 1, weight: 10 },
    ],
  },
  id: 'flag-2',
  key: 'theme',
  kind: ROLLOUT_FLAG_KIND.STRING,
  variations: [{ value: 'light' }, { value: 'dark' }],
};

const userPrincipal: AuthPrincipal = {
  kind: AUTH_PRINCIPAL_KIND_USER,
  readOnly: false,
  sub: 'user-1',
};

const permissionsFor = (method: keyof RolloutResolver): unknown => {
  return Reflect.getMetadata(
    PERMISSIONS_KEY,
    RolloutResolver.prototype[method],
  );
};

describe('RolloutResolver', () => {
  let resolver: RolloutResolver;
  let rolloutService: RolloutService;
  let logger: LoggerService;

  const mockRolloutService = createMock<RolloutService>({
    create: vi.fn().mockResolvedValue(flag),
    evaluateAll: vi.fn().mockResolvedValue([
      {
        key: 'new-dashboard',
        kind: ROLLOUT_FLAG_KIND.BOOLEAN,
        reason: ROLLOUT_EVALUATION_REASON.FALLTHROUGH,
        value: true,
        variationIndex: 1,
      },
      {
        key: 'theme',
        kind: ROLLOUT_FLAG_KIND.STRING,
        reason: ROLLOUT_EVALUATION_REASON.TARGET_ROLES,
        value: 'light',
        variationIndex: 0,
      },
    ]),
    findAll: vi.fn().mockResolvedValue([flag]),
    findById: vi.fn().mockResolvedValue(flag),
    remove: vi.fn().mockResolvedValue(true),
    update: vi.fn().mockResolvedValue(flag),
  });

  beforeAll(async () => {
    const app = await Test.createTestingModule({
      providers: [
        RolloutResolver,
        GqlPermissionsGuard,
        { provide: LoggerService, useValue: createMock<LoggerService>() },
        { provide: RolloutService, useValue: mockRolloutService },
        { provide: RolesRepository, useValue: createRolesRepositoryMock() },
      ],
    }).compile();

    resolver = app.get<RolloutResolver>(RolloutResolver);
    rolloutService = app.get<RolloutService>(RolloutService);
    logger = app.get<LoggerService>(LoggerService);
  });

  describe('delegation', () => {
    test('rolloutFlags lists mapped flags', async () => {
      const result = await resolver.rolloutFlags();
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'flag-1',
        kind: ROLLOUT_FLAG_KIND.BOOLEAN,
        variations: [{ valueJson: 'false' }, { valueJson: 'true' }],
      });
      expect(rolloutService.findAll).toHaveBeenCalled();
    });

    test('rolloutFlag fetches and maps by id', async () => {
      const result = await resolver.rolloutFlag('flag-1');
      expect(result?.id).toBe('flag-1');
      expect(result?.fallthrough).toEqual({
        variations: [{ variation: 1, weight: 100 }],
      });
      expect(rolloutService.findById).toHaveBeenCalledWith('flag-1');
    });

    test('myFeatureFlags returns typed evaluation shape', async () => {
      const result = await resolver.myFeatureFlags(userPrincipal);
      expect(result).toEqual([
        {
          enabled: true,
          key: 'new-dashboard',
          kind: ROLLOUT_FLAG_KIND.BOOLEAN,
          reason: ROLLOUT_EVALUATION_REASON.FALLTHROUGH,
          valueJson: 'true',
          variationIndex: 1,
        },
        {
          enabled: false,
          key: 'theme',
          kind: ROLLOUT_FLAG_KIND.STRING,
          reason: ROLLOUT_EVALUATION_REASON.TARGET_ROLES,
          valueJson: '"light"',
          variationIndex: 0,
        },
      ]);
      expect(rolloutService.evaluateAll).toHaveBeenCalledWith(userPrincipal);
    });

    test('createRolloutFlag maps typed boolean defaults through', async () => {
      await resolver.createRolloutFlag({
        description: null,
        enabled: true,
        fallthrough: null,
        key: 'new-dashboard',
        kind: null,
        offVariation: null,
        targetRoles: ['admin'],
        variations: null,
      });
      expect(rolloutService.create).toHaveBeenCalledWith({
        description: null,
        enabled: true,
        key: 'new-dashboard',
        targetRoles: ['admin'],
      });
    });

    test('createRolloutFlag maps string kind + allocations', async () => {
      vi.mocked(rolloutService.create).mockResolvedValueOnce(stringFlag);
      const result = await resolver.createRolloutFlag({
        description: null,
        enabled: true,
        fallthrough: {
          variations: [
            { variation: 0, weight: 90 },
            { variation: 1, weight: 10 },
          ],
        },
        key: 'theme',
        kind: ROLLOUT_FLAG_KIND.STRING,
        offVariation: 0,
        targetRoles: [],
        variations: [
          { description: null, name: null, valueJson: '"light"' },
          { description: null, name: null, valueJson: '"dark"' },
        ],
      });
      expect(rolloutService.create).toHaveBeenCalledWith({
        description: null,
        enabled: true,
        fallthrough: {
          variations: [
            { variation: 0, weight: 90 },
            { variation: 1, weight: 10 },
          ],
        },
        key: 'theme',
        kind: ROLLOUT_FLAG_KIND.STRING,
        offVariation: 0,
        targetRoles: [],
        variations: [{ value: 'light' }, { value: 'dark' }],
      });
      expect(result.kind).toBe(ROLLOUT_FLAG_KIND.STRING);
      expect(result.variations.map((v) => v.valueJson)).toEqual([
        '"light"',
        '"dark"',
      ]);
    });

    test('createRolloutFlag propagates domain validation errors', async () => {
      vi.mocked(rolloutService.create).mockRejectedValueOnce(
        new BadRequestException('fallthrough weights must sum to 100'),
      );
      await expect(
        resolver.createRolloutFlag({
          description: null,
          enabled: true,
          fallthrough: {
            variations: [{ variation: 0, weight: 50 }],
          },
          key: 'bad-weights',
          kind: ROLLOUT_FLAG_KIND.BOOLEAN,
          offVariation: 0,
          targetRoles: [],
          variations: [
            { description: null, name: null, valueJson: 'false' },
            { description: null, name: null, valueJson: 'true' },
          ],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    test('updateRolloutFlag forwards only provided typed fields', async () => {
      await resolver.updateRolloutFlag({
        description: null,
        enabled: null,
        fallthrough: {
          variations: [{ variation: 1, weight: 100 }],
        },
        id: 'flag-1',
        key: null,
        kind: null,
        offVariation: 0,
        targetRoles: ['viewer'],
        variations: null,
      });
      expect(rolloutService.update).toHaveBeenCalledWith('flag-1', {
        description: null,
        fallthrough: {
          variations: [{ variation: 1, weight: 100 }],
        },
        offVariation: 0,
        targetRoles: ['viewer'],
      });
    });

    test('updateRolloutFlag propagates invalid config from service', async () => {
      vi.mocked(rolloutService.update).mockRejectedValueOnce(
        new BadRequestException('offVariation out of range'),
      );
      await expect(
        resolver.updateRolloutFlag({
          description: null,
          enabled: null,
          fallthrough: null,
          id: 'flag-1',
          key: null,
          kind: null,
          offVariation: 99,
          targetRoles: null,
          variations: null,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    test('deleteRolloutFlag removes by id', async () => {
      const result = await resolver.deleteRolloutFlag('flag-1');
      expect(result).toBe(true);
      expect(rolloutService.remove).toHaveBeenCalledWith('flag-1');
    });
  });

  describe('evaluateFeatureFlags', () => {
    test('anonymous call evaluates with anonymousId principal', async () => {
      vi.mocked(rolloutService.evaluateAll).mockClear();
      const result = await resolver.evaluateFeatureFlags(
        ANONYMOUS_ID,
        'openthrottle-developer',
        undefined,
      );

      expect(result).toHaveLength(2);
      expect(rolloutService.evaluateAll).toHaveBeenCalledWith({
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: false,
        sub: ANONYMOUS_ID,
      });
      expect(logger.debug).toHaveBeenCalled();
    });

    test('authenticated call prefers principal over anonymousId', async () => {
      vi.mocked(rolloutService.evaluateAll).mockClear();
      await resolver.evaluateFeatureFlags(ANONYMOUS_ID, null, userPrincipal);

      expect(rolloutService.evaluateAll).toHaveBeenCalledWith(userPrincipal);
    });

    test('missing anonymousId uses degraded shared subject', async () => {
      vi.mocked(rolloutService.evaluateAll).mockClear();
      await resolver.evaluateFeatureFlags(null, null, undefined);

      expect(rolloutService.evaluateAll).toHaveBeenCalledWith({
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: false,
        sub: ROLLOUT_DEGRADED_ANONYMOUS_SUB,
      });
    });

    test('non-UUID anonymousId degrades to the shared subject instead of reaching the uuid lookup', async () => {
      vi.mocked(rolloutService.evaluateAll).mockClear();
      await resolver.evaluateFeatureFlags('verify-anon', null, undefined);

      expect(rolloutService.evaluateAll).toHaveBeenCalledWith({
        kind: AUTH_PRINCIPAL_KIND_USER,
        readOnly: false,
        sub: ROLLOUT_DEGRADED_ANONYMOUS_SUB,
      });
    });

    test('skips applicationKey stub log when blank', async () => {
      vi.mocked(logger.debug).mockClear();
      await resolver.evaluateFeatureFlags(ANONYMOUS_ID, '  ', undefined);
      expect(logger.debug).not.toHaveBeenCalled();
    });
  });

  describe('permission gating metadata', () => {
    test('admin reads and deprecated myFeatureFlags require flags:read', () => {
      expect(permissionsFor('rolloutFlags')).toEqual([PERMISSIONS.FLAGS_READ]);
      expect(permissionsFor('rolloutFlag')).toEqual([PERMISSIONS.FLAGS_READ]);
      expect(permissionsFor('myFeatureFlags')).toEqual([
        PERMISSIONS.FLAGS_READ,
      ]);
    });

    test('evaluateFeatureFlags does not require flags:read', () => {
      expect(permissionsFor('evaluateFeatureFlags')).toBeUndefined();
    });

    test('mutations require flags:write (denied to viewer)', () => {
      expect(permissionsFor('createRolloutFlag')).toEqual([
        PERMISSIONS.FLAGS_WRITE,
      ]);
      expect(permissionsFor('updateRolloutFlag')).toEqual([
        PERMISSIONS.FLAGS_WRITE,
      ]);
      expect(permissionsFor('deleteRolloutFlag')).toEqual([
        PERMISSIONS.FLAGS_WRITE,
      ]);
    });
  });
});
