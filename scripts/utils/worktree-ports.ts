/**
 * @description Deterministic per-worktree app-port allocation — the .ts home
 * of the logic that lived in the *sourced* scripts/worktree_ports.sh. The
 * provisioner imports it directly instead of sourcing exports.
 *
 * Running OpenThrottle to build OpenThrottle means each worktree's dev servers
 * would otherwise fight the ports the main checkout already binds. Each
 * worktree gets its own coherent block in the 7000 range, derived from the
 * worktree name (POSIX cksum CRC — kept bit-compatible so existing worktrees
 * keep their blocks), with a free-port bump to dodge the rare collision.
 *
 * Only the SEVEN app ports are offset by default. Postgres (6010) and Redis
 * (6011) are left alone — worktrees share the main checkout's already-running
 * database. The two spare offsets of the 10-wide block (base+8, base+9) are
 * reserved for the Postgres/Redis of a worktree that opts into its OWN database
 * (`pnpm worktree:db isolate`); see {@link resolveWorktreeDbPorts}.
 *
 * IMPORTANT: this module must stay dependency-free (node builtins only). It
 * runs during worktree provisioning, before `pnpm install` has populated the
 * new worktree's node_modules.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { run } from './exec.ts';

/**
 * @description The canonical 6020..6026 ports from .env.default, in app order. The block
 * preserves these relative offsets (developer=base+0 … mcp=base+6). This is
 * the single source for the provisioner's port-rewrite map.
 */
export const CANONICAL_APP_PORTS = {
  admin: 6022,
  // Reserved slot: the CMS app was never built. Kept so the offsets below
  // stay put — see the reservation note under `email`.
  cms: 6023,
  developer: 6020,
  // Reserved slot: openthrottle-email was retired, but its offset MUST stay.
  // Every worktree's port block is derived from the *relative* offsets in this
  // map, so dropping a key shifts every later one — removing `email` would move
  // `mcp` from base+6 to base+5 and silently re-point the MCP port of every
  // worktree already provisioned on disk. Do not "clean this up".
  email: 6024,
  mcp: 6026,
  server: 6021,
  website: 6025,
} as const;

export type CanonicalAppPortsKey = keyof typeof CANONICAL_APP_PORTS;
export type CanonicalAppPortsValue =
  (typeof CANONICAL_APP_PORTS)[CanonicalAppPortsKey];

/** @description The app names in canonical order, for cast-free iteration over the map. */
export const APP_PORT_NAMES: readonly CanonicalAppPortsKey[] = [
  'admin',
  'cms',
  'developer',
  'email',
  'mcp',
  'server',
  'website',
] as const;

export const PORT_BASE_MIN = 7000; // first worktree block
export const PORT_BLOCKS = 50; // deterministic blocks 7000, 7010, … 7490
export const PORT_BLOCK_SIZE = 10;
export const PORT_BASE_MAX = 7990; // ceiling while bumping (collision headroom)

/**
 * @description Offsets inside a block reserved for an isolated worktree's own Postgres and
 * Redis. Offsets 0-6 are the app ports (see {@link CANONICAL_APP_PORTS}); 7 is
 * left spare.
 */
export const DB_PORT_OFFSETS = { postgres: 8, redis: 9 } as const;

export type DbPortOffsetsKey = keyof typeof DB_PORT_OFFSETS;
export type DbPortOffsetsValue = (typeof DB_PORT_OFFSETS)[DbPortOffsetsKey];

/** @description The host ports an isolated worktree's database uses. */
export interface WorktreeDbPorts {
  readonly postgres: number;
  readonly redis: number;
}

/** @description The seven app ports for a block base, preserving the canonical offsets. */
export const portsForBase = (
  base: number,
): Record<CanonicalAppPortsKey, number> => {
  return {
    admin: base + 2,
    cms: base + 3,
    developer: base,
    email: base + 4,
    mcp: base + 6,
    server: base + 1,
    website: base + 5,
  };
};

/**
 * @description POSIX `cksum` CRC (ISO/IEC 8802-3 CRC-32, MSB-first, length appended,
 * complemented) — byte-compatible with the shell's `printf '%s' name | cksum`
 * so existing worktrees keep their deterministic block.
 */
export const posixCksum = (input: string): number => {
  const bytes = Buffer.from(input, 'utf8');
  let crc = 0;

  const feed = (byte: number): void => {
    crc ^= byte << 24;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x80000000 ? ((crc << 1) ^ 0x04c11db7) >>> 0 : (crc << 1) >>> 0; // prettier-ignore
    }
  };

  for (const byte of bytes) {
    feed(byte);
  }

  // The length is fed low byte first, until exhausted.
  let length = bytes.length;
  while (length > 0) {
    feed(length & 0xff);
    length >>>= 8;
  }

  return ~crc >>> 0;
};

/** @description The deterministic block base for a worktree name (before collision bump). */
export const deriveBase = (name: string): number => {
  return PORT_BASE_MIN + (posixCksum(name) % PORT_BLOCKS) * PORT_BLOCK_SIZE;
};

/** @description True when a TCP port has a LISTENing socket on this host. */
export const isPortListening = (port: number): boolean => {
  return (
    run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN'], {
      allowFailure: true,
    }).exitCode === 0
  );
};

export interface ResolvePortsOptions {
  /** Injectable port probe, for tests; defaults to lsof. */
  isPortInUse?: (port: number) => boolean;
  /** Worktree directory holding the .worktree-ports pin; omit to skip caching. */
  worktreeDir?: string;
}

export interface ResolvedPorts {
  base: number;
  ports: Record<CanonicalAppPortsKey, number>;
}

const CACHE_FILENAME = '.worktree-ports';

const readCachedBase = (worktreeDir: string): number | undefined => {
  try {
    const contents = readFileSync(join(worktreeDir, CACHE_FILENAME), 'utf8');
    const match = contents.match(/^OT_PORT_BASE=(\d+)$/m);

    return match ? Number(match[1]) : undefined;
  } catch {
    return undefined;
  }
};

const writeCachedBase = (worktreeDir: string, base: number): void => {
  try {
    writeFileSync(join(worktreeDir, CACHE_FILENAME), `OT_PORT_BASE=${base}\n`);
  } catch {
    // Cache write failure is non-fatal — the deterministic hash re-resolves.
  }
};

/**
 * @description Resolve the app-port block for a worktree: cached pin first (so a worktree
 * keeps its ports across re-setups even through a collision-bumped
 * allocation), then the deterministic hash slot, bumping past blocks that are
 * (partly) in use. Throws when no block is free below the ceiling.
 */
export const resolveWorktreePorts = (
  name: string,
  options: ResolvePortsOptions = {},
): ResolvedPorts => {
  const isPortInUse = options.isPortInUse ?? isPortListening;

  const cached = options.worktreeDir
    ? readCachedBase(options.worktreeDir)
    : undefined;

  let base = cached;

  if (base === undefined) {
    base = deriveBase(name);

    const blockFree = (candidate: number): boolean => {
      for (let port = candidate; port <= candidate + 6; port += 1) {
        if (isPortInUse(port)) {
          return false;
        }
      }

      return true;
    };

    while (!blockFree(base)) {
      base += PORT_BLOCK_SIZE;

      if (base > PORT_BASE_MAX) {
        throw new Error(
          `worktree-ports: no free app-port block in ${PORT_BASE_MIN}-${PORT_BASE_MAX}`,
        );
      }
    }
  }

  if (options.worktreeDir) {
    writeCachedBase(options.worktreeDir, base);
  }

  return { base, ports: portsForBase(base) };
};

/** @description The isolated-database ports of a block: base+8 (Postgres) and base+9 (Redis). */
export const dbPortsForBase = (base: number): WorktreeDbPorts => {
  return {
    postgres: base + DB_PORT_OFFSETS.postgres,
    redis: base + DB_PORT_OFFSETS.redis,
  };
};

/**
 * @description Allocate an isolated worktree's Postgres/Redis host ports from its existing
 * block: base+8/base+9, with the same free-port bump as the app block — step a
 * whole block (10) at a time while either port is in use, throwing past the
 * ceiling. The app-port derivation above is untouched, so worktrees already on
 * disk keep their blocks.
 */
export const resolveWorktreeDbPorts = (
  base: number,
  options: Pick<ResolvePortsOptions, 'isPortInUse'> = {},
): WorktreeDbPorts => {
  const isPortInUse = options.isPortInUse ?? isPortListening;
  let candidate = base;

  while (
    isPortInUse(candidate + DB_PORT_OFFSETS.postgres) ||
    isPortInUse(candidate + DB_PORT_OFFSETS.redis)
  ) {
    candidate += PORT_BLOCK_SIZE;

    if (candidate > PORT_BASE_MAX) {
      throw new Error(
        `worktree-ports: no free Postgres/Redis port pair in ${PORT_BASE_MIN}-${PORT_BASE_MAX + DB_PORT_OFFSETS.redis}`,
      );
    }
  }

  return dbPortsForBase(candidate);
};
