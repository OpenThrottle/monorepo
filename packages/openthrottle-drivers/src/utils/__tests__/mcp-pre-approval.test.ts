/**
 * @description Headless MCP pre-approval (docs/workflows/ot-loop-job.md § 14): the claude driver
 * names exactly the resolved servers, every other driver's argv is unchanged by them, and the
 * `preApprovesMcp` capability is recorded truthfully per driver.
 */

import { describe, expect, it } from 'vitest';

import type { DriverInvocationConfig } from '../../types/index.ts';
import {
  ALL_DRIVERS,
  antigravityDriver,
  claudeDriver,
  codexDriver,
  cursorDriver,
  grokDriver,
  opencodeDriver,
} from '../driver-registry.ts';

const PROMPT = 'do the thing';
const CLAUDE_BASE = `claude -p --permission-mode acceptEdits "${PROMPT}" --output-format stream-json --verbose`;

const config = (
  extra: Omit<DriverInvocationConfig, 'iteration' | 'prompt'>,
): DriverInvocationConfig => {
  return { iteration: 1, prompt: PROMPT, ...extra };
};

describe('claude MCP pre-approval', () => {
  describe('when no server was resolved', () => {
    it('emits no --allowedTools', () => {
      expect(
        claudeDriver.buildShellCommand(
          config({
            repoAgentConfig: { kind: 'trusted', mcpServerNames: [] },
          }),
        ),
      ).toBe(CLAUDE_BASE);
    });
  });

  describe('when servers were resolved', () => {
    it('allows exactly one mcp__<server> per name', () => {
      expect(
        claudeDriver.buildShellCommand(
          config({
            repoAgentConfig: {
              kind: 'trusted',
              mcpServerNames: ['openthrottle-mcp', 'playwright'],
            },
          }),
        ),
      ).toBe(
        `${CLAUDE_BASE} --allowedTools mcp__openthrottle-mcp mcp__playwright`,
      );
    });

    it('lists Bash patterns first, then servers, in one flag', () => {
      expect(
        claudeDriver.buildShellCommand(
          config({
            allowedCommands: ['git status'],
            repoAgentConfig: {
              kind: 'trusted',
              mcpServerNames: ['playwright'],
            },
          }),
        ),
      ).toBe(
        `${CLAUDE_BASE} --allowedTools "Bash(git status)" mcp__playwright`,
      );
    });

    it('pre-approves them for an isolated run too', () => {
      const command = claudeDriver.buildShellCommand(
        config({
          repoAgentConfig: {
            kind: 'isolated',
            mcpServerNames: ['maestro'],
            mcpServers: {},
          },
        }),
      );

      expect(command).toContain(' --allowedTools mcp__maestro');
      expect(command).toContain('--strict-mcp-config');
    });

    it('shell-escapes a hostile server name', () => {
      const command = claudeDriver.buildShellCommand(
        config({
          repoAgentConfig: {
            kind: 'trusted',
            mcpServerNames: ['x$(id)'],
          },
        }),
      );

      expect(command).toContain('"mcp__x\\$(id)"');
    });
  });
});

describe('drivers that do not emit per-server approvals', () => {
  const withServers = config({
    repoAgentConfig: { kind: 'trusted', mcpServerNames: ['playwright'] },
  });
  const without = config({});

  it.each([
    ['antigravity', antigravityDriver],
    ['codex', codexDriver],
    ['cursor', cursorDriver],
    ['grok', grokDriver],
    ['opencode', opencodeDriver],
  ] as const)('%s argv ignores the resolved names', (_id, driver) => {
    expect(driver.buildShellCommand(withServers)).toBe(
      driver.buildShellCommand(without),
    );
  });

  it('keeps cursor on --approve-mcps --trust', () => {
    expect(cursorDriver.buildShellCommand(withServers)).toContain(
      '--approve-mcps --trust',
    );
  });

  it('keeps antigravity on --dangerously-skip-permissions', () => {
    expect(antigravityDriver.buildShellCommand(withServers)).toContain(
      '--dangerously-skip-permissions',
    );
  });

  it('keeps opencode on --auto', () => {
    expect(opencodeDriver.buildShellCommand(withServers)).toContain(' --auto ');
  });
});

describe('preApprovesMcp capability', () => {
  it('is recorded per driver', () => {
    const matrix = Object.fromEntries(
      ALL_DRIVERS.map((driver) => [
        driver.id,
        driver.capabilities.preApprovesMcp,
      ]),
    );

    expect(matrix).toEqual({
      antigravity: true,
      claude: true,
      codex: false,
      cursor: true,
      grok: false,
      opencode: true,
    });
  });
});
