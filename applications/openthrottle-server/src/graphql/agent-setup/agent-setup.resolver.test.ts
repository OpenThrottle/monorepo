import { createMock } from '@golevelup/ts-vitest';
import type { ConfigService } from '@nestjs/config';
import type { AuthPrincipal } from '@openthrottle/nestjs-auth';
import { AUTH_PRINCIPAL_KIND_USER } from '@openthrottle/nestjs-auth';
import { PERMISSIONS } from '@openthrottle/nestjs-rbac';
import type {
  RolesRepository,
  UserDisabledAgentClisRepository,
  UserFavoriteAgentModelsRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  createRolesRepositoryMock,
  createUserDisabledAgentClisRepositoryMock,
  createUserFavoriteAgentModelsRepositoryMock,
} from '@openthrottle/nestjs-repositories-server/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AGENT_CLI_INSTALL_ENABLED_ENV } from './agent-setup.constants.ts';
import { AgentSetupResolver } from './agent-setup.resolver.ts';
import type { AgentSetupService } from './agent-setup.service.ts';

const human: AuthPrincipal = {
  kind: AUTH_PRINCIPAL_KIND_USER,
  readOnly: false,
  sub: 'user-1',
};

/** @description Build a resolver with a ConfigService whose flag is `enabled`, and a mocked setup service. */
function build(
  enabled: boolean,
  permissions: readonly string[] = [],
): {
  resolver: AgentSetupResolver;
  setModelEnabled: ReturnType<typeof vi.fn>;
  setModelFavorite: ReturnType<typeof vi.fn>;
  setModelsEnabled: ReturnType<typeof vi.fn>;
  setPreferenceEnabled: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
} {
  const start = vi.fn().mockReturnValue('run-123');
  const config = createMock<ConfigService>({
    get: vi.fn((key: string) => {
      if (key !== AGENT_CLI_INSTALL_ENABLED_ENV) {
        return undefined;
      }
      return enabled ? 'true' : '';
    }),
  });
  const rolesMock = createRolesRepositoryMock();
  rolesMock.getPermissionsForUser.mockResolvedValue([...permissions]);
  const roles = createMock<RolesRepository>(rolesMock);
  const setPreferenceEnabled = vi.fn().mockResolvedValue(undefined);
  const setModelEnabled = vi.fn().mockResolvedValue(undefined);
  const setModelFavorite = vi.fn().mockResolvedValue(undefined);
  const setModelsEnabled = vi.fn().mockResolvedValue(undefined);
  const disabledAgentClis = createMock<UserDisabledAgentClisRepository>({
    ...createUserDisabledAgentClisRepositoryMock(),
    setEnabled: setPreferenceEnabled,
    setModelEnabled,
    setModelsEnabled,
  });
  const favoriteAgentModels = createMock<UserFavoriteAgentModelsRepository>({
    ...createUserFavoriteAgentModelsRepositoryMock(),
    setModelFavorite,
  });
  const setupService = createMock<AgentSetupService>({ start });
  return {
    resolver: new AgentSetupResolver(
      config,
      disabledAgentClis,
      favoriteAgentModels,
      roles,
      setupService,
    ),
    setModelEnabled,
    setModelFavorite,
    setModelsEnabled,
    setPreferenceEnabled,
    start,
  };
}

describe('AgentSetupResolver', () => {
  beforeEach(() => vi.clearAllMocks());

  it('resolves a disabled result and never spawns when the flag is off', () => {
    const { resolver, start } = build(false);
    const result = resolver.installAgentCli('claude');
    expect(result.disabled).toBe(true);
    expect(result.runId).toBeNull();
    expect(result.errorMessage).toMatch(/OT_AGENT_CLI_INSTALL_ENABLED/);
    expect(start).not.toHaveBeenCalled();
  });

  it('rejects an unknown driver without spawning', () => {
    const { resolver, start } = build(true);
    const result = resolver.installAgentCli('totally-not-a-cli');
    expect(result.disabled).toBe(false);
    expect(result.runId).toBeNull();
    expect(result.errorMessage).toMatch(/Unknown agent CLI driver/);
    expect(start).not.toHaveBeenCalled();
  });

  it('starts an install run and returns the runId when enabled + valid', () => {
    const { resolver, start } = build(true);
    const result = resolver.installAgentCli('claude');
    expect(result.disabled).toBe(false);
    expect(result.errorMessage).toBeNull();
    expect(result.runId).toBe('run-123');
    expect(result.mode).toBe('install');
    expect(start).toHaveBeenCalledWith({ driver: 'claude', mode: 'install' });
  });

  it('starts an update run with mode=update', () => {
    const { resolver, start } = build(true);
    const result = resolver.updateAgentCli('opencode');
    expect(result.runId).toBe('run-123');
    expect(result.mode).toBe('update');
    expect(start).toHaveBeenCalledWith({ driver: 'opencode', mode: 'update' });
  });

  it('reports config: installEnabled + canManage (has settings:write)', async () => {
    const { resolver } = build(true, [PERMISSIONS.SETTINGS_WRITE]);
    const config = await resolver.agentCliSetupConfig(human);
    expect(config).toEqual({ canManage: true, installEnabled: true });
  });

  it('reports canManage=false without settings:write, installEnabled=false when off', async () => {
    const { resolver } = build(false, [PERMISSIONS.SETTINGS_READ]);
    const config = await resolver.agentCliSetupConfig(human);
    expect(config).toEqual({ canManage: false, installEnabled: false });
  });

  it('reports canManage=false for an unauthenticated principal', async () => {
    const { resolver } = build(true);
    const config = await resolver.agentCliSetupConfig(undefined);
    expect(config).toEqual({ canManage: false, installEnabled: true });
  });

  describe('setAgentEnabled', () => {
    it('persists a disable and echoes the state', async () => {
      const { resolver, setPreferenceEnabled } = build(true);
      const result = await resolver.setAgentEnabled(human, 'claude', false);
      expect(result).toEqual({ driver: 'claude', enabled: false });
      expect(setPreferenceEnabled).toHaveBeenCalledWith(
        'user-1',
        'claude',
        false,
      );
    });

    it('persists a re-enable and echoes the state', async () => {
      const { resolver, setPreferenceEnabled } = build(true);
      const result = await resolver.setAgentEnabled(human, 'cursor', true);
      expect(result).toEqual({ driver: 'cursor', enabled: true });
      expect(setPreferenceEnabled).toHaveBeenCalledWith(
        'user-1',
        'cursor',
        true,
      );
    });

    it('rejects an unknown driver without persisting', async () => {
      const { resolver, setPreferenceEnabled } = build(true);
      await expect(
        resolver.setAgentEnabled(human, 'totally-not-a-cli', false),
      ).rejects.toThrow(/Unknown agent CLI driver/);
      expect(setPreferenceEnabled).not.toHaveBeenCalled();
    });

    it('rejects an unauthenticated principal', async () => {
      const { resolver, setPreferenceEnabled } = build(true);
      await expect(
        resolver.setAgentEnabled(undefined, 'claude', false),
      ).rejects.toThrow(/authenticated user/);
      expect(setPreferenceEnabled).not.toHaveBeenCalled();
    });
  });

  describe('setAgentModelEnabled', () => {
    it('persists a per-model disable and echoes the state', async () => {
      const { resolver, setModelEnabled } = build(true);
      const result = await resolver.setAgentModelEnabled(
        human,
        'claude',
        'opus',
        false,
      );
      expect(result).toEqual({
        driver: 'claude',
        enabled: false,
        model: 'opus',
      });
      expect(setModelEnabled).toHaveBeenCalledWith(
        'user-1',
        'claude',
        'opus',
        false,
      );
    });

    it('rejects an unknown driver without persisting', async () => {
      const { resolver, setModelEnabled } = build(true);
      await expect(
        resolver.setAgentModelEnabled(human, 'nope', 'm', true),
      ).rejects.toThrow(/Unknown agent CLI driver/);
      expect(setModelEnabled).not.toHaveBeenCalled();
    });

    it('rejects an unauthenticated principal', async () => {
      const { resolver, setModelEnabled } = build(true);
      await expect(
        resolver.setAgentModelEnabled(undefined, 'claude', 'opus', false),
      ).rejects.toThrow(/authenticated user/);
      expect(setModelEnabled).not.toHaveBeenCalled();
    });
  });

  describe('setAgentModelsEnabled', () => {
    it('bulk-persists the state for every model and echoes it', async () => {
      const { resolver, setModelsEnabled } = build(true);
      const result = await resolver.setAgentModelsEnabled(
        human,
        'cursor',
        ['a', 'b'],
        false,
      );
      expect(result).toEqual({ driver: 'cursor', enabled: false });
      expect(setModelsEnabled).toHaveBeenCalledWith(
        'user-1',
        'cursor',
        ['a', 'b'],
        false,
      );
    });

    it('rejects an unknown driver without persisting', async () => {
      const { resolver, setModelsEnabled } = build(true);
      await expect(
        resolver.setAgentModelsEnabled(human, 'nope', ['a'], true),
      ).rejects.toThrow(/Unknown agent CLI driver/);
      expect(setModelsEnabled).not.toHaveBeenCalled();
    });

    it('rejects an unauthenticated principal', async () => {
      const { resolver, setModelsEnabled } = build(true);
      await expect(
        resolver.setAgentModelsEnabled(undefined, 'cursor', ['a'], true),
      ).rejects.toThrow(/authenticated user/);
      expect(setModelsEnabled).not.toHaveBeenCalled();
    });
  });

  describe('setAgentModelFavorite', () => {
    it('persists a favorite and echoes the state', async () => {
      const { resolver, setModelFavorite } = build(true);
      const result = await resolver.setAgentModelFavorite(
        human,
        'cursor',
        'gpt-5.2',
        true,
      );
      expect(result).toEqual({
        driver: 'cursor',
        favorite: true,
        model: 'gpt-5.2',
      });
      expect(setModelFavorite).toHaveBeenCalledWith(
        'user-1',
        'cursor',
        'gpt-5.2',
        true,
      );
    });

    it('rejects an unknown driver without persisting', async () => {
      const { resolver, setModelFavorite } = build(true);
      await expect(
        resolver.setAgentModelFavorite(human, 'nope', 'm', true),
      ).rejects.toThrow(/Unknown agent CLI driver/);
      expect(setModelFavorite).not.toHaveBeenCalled();
    });

    it('rejects an unauthenticated principal', async () => {
      const { resolver, setModelFavorite } = build(true);
      await expect(
        resolver.setAgentModelFavorite(undefined, 'cursor', 'gpt-5.2', true),
      ).rejects.toThrow(/authenticated user/);
      expect(setModelFavorite).not.toHaveBeenCalled();
    });
  });
});
