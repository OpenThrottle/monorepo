import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { isRecord } from '@openthrottle/nodejs-utils';

/**
 * @description Relative path of the single source of truth for a repo's MCP servers.
 */
const AGENT_CONFIG_PATH = '.agents/agent-config.json';

/**
 * @description The sorted, de-duplicated union of server name lists.
 */
export const mergeServerNames = (
  ...lists: readonly (readonly string[])[]
): readonly string[] => {
  return [...new Set(lists.flat())].sort();
};

/**
 * @description Names of the `defaultOn: true` servers in a checkout's `.agents/agent-config.json`.
 * A missing, unreadable or malformed file yields none, because a run must not fail over tooling.
 */
export const readDefaultOnMcpServerNames = async (
  checkoutDirectory: string,
): Promise<readonly string[]> => {
  let parsed: unknown;
  try {
    const raw = await readFile(join(checkoutDirectory, AGENT_CONFIG_PATH), {
      encoding: 'utf8',
    });
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!isRecord(parsed) || !isRecord(parsed['mcpServers'])) {
    return [];
  }

  return Object.entries(parsed['mcpServers'])
    .filter(([, server]) => isRecord(server) && server['defaultOn'] === true)
    .map(([name]) => name);
};
