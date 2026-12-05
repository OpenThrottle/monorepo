#!/usr/bin/env node

import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ROLE_PERMISSIONS, ROLES } from '@openthrottle/nestjs-rbac';

import { createLogger } from './utils/logger.ts';

const logger = createLogger();

/**
 * @description Enforces the RBAC invariant that the `admin` role is the full permission
 * superset in the DB seed, mirroring @openthrottle/nestjs-rbac
 * `ROLE_PERMISSIONS[ADMIN] = Object.values(PERMISSIONS)`
 * (packages/nestjs-rbac/src/roles/roles.constants.ts).
 *
 * The bug this guards against: migration 034 grants admin every permission via a
 * `CROSS JOIN permissions` — but that is a point-in-time snapshot. When a later
 * migration inserts a NEW permission it must ALSO re-grant it to admin (as 085 did
 * for flags:*). Migration 045 added plans:read/plans:write and forgot to, so admin
 * silently lost coverage on any DB migrated forward from 034 (fixed by 092).
 *
 * This check parses databases/openthrottle/migrations/*.sql statically (no DB needed) and fails if
 * any permission defined by a migration is never granted to admin by an equal-or-later
 * migration — either by an explicit `p.name IN (...)` grant or a blanket
 * `CROSS JOIN permissions WHERE r.name = 'admin'`. Note a blanket grant only covers
 * permissions DEFINED UP TO the migration it appears in; permissions added afterwards
 * need their own admin grant.
 *
 * It also guards the `read-only` role (migration 210), mirroring
 * `ROLE_PERMISSIONS[READ_ONLY]`: every `*:read` permission a migration defines must be
 * granted to `read-only` (same snapshot semantics), `read-only` must hold nothing that
 * is not `*:read`, and the SQL grant set must equal the TS table in both directions.
 * Neither check models `DELETE FROM role_permissions` (the corpus has no revokes); a
 * revoke would need the same treatment in both.
 */

const MIGRATIONS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'databases',
  'openthrottle',
  'migrations',
);

/** @description Global matcher for permission-name string literals inside a SQL fragment. */
const PERMISSION_LITERAL = /'([a-z][a-z_]*:[a-z][a-z_]*)'/g;

export interface MigrationFile {
  readonly filename: string;
  readonly sql: string;
}

/** @description A permission defined by a migration, with the file that defined it. */
export interface DefinedPermission {
  readonly filename: string;
  readonly name: string;
}

/** @description Split SQL into individual statements. The migration corpus has no `;` inside literals. */
const statements = (sql: string): string[] => {
  return sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
};

const permissionLiterals = (fragment: string): string[] => {
  const names = new Set<string>();
  for (const [, name] of fragment.matchAll(PERMISSION_LITERAL)) {
    if (name !== undefined) names.add(name);
  }
  return [...names];
};

/**
 * @description Permission names DEFINED by a statement — i.e. inserted into the
 * `permissions` table. Grants (`role_permissions`) are ignored here.
 */
export const permissionsDefinedInStatement = (statement: string): string[] => {
  return /insert\s+into\s+permissions\b/i.test(statement)
    ? permissionLiterals(statement)
    : [];
};

/**
 * @description How a statement grants the named role (`admin` by default).
 * `blanket` = a `CROSS JOIN permissions` grant covering every permission defined so
 * far; `names` = an explicit `p.name IN (...)` list. Returns null when the statement
 * does not grant that role (wrong table, or a different role).
 */
export const roleGrantInStatement = (
  statement: string,
  role: string,
): { blanket: boolean; names: string[] } | null => {
  if (!/insert\s+into\s+role_permissions\b/i.test(statement)) return null;
  const roleName = statement.match(/r\.name\s*=\s*'([^']+)'/i)?.[1];
  if (roleName?.toLowerCase() !== role.toLowerCase()) return null;

  const inList = statement.match(/p\.name\s+in\s*\(([^)]*)\)/i);
  if (inList) {
    return { blanket: false, names: permissionLiterals(inList[1] ?? '') };
  }

  if (/cross\s+join\s+permissions\b/i.test(statement)) {
    return { blanket: true, names: [] };
  }
  return null;
};

/** @description How a statement grants the `admin` role; see {@link roleGrantInStatement}. */
export const adminGrantInStatement = (
  statement: string,
): { blanket: boolean; names: string[] } | null => {
  return roleGrantInStatement(statement, ROLES.ADMIN);
};

/**
 * @description Pure coverage check. Given migration files (any order), returns the
 * permissions that are defined but never granted to admin by an equal-or-later
 * migration. An empty array means admin is the full superset.
 */
export const findAdminPermissionGaps = (
  files: readonly MigrationFile[],
): DefinedPermission[] => {
  const ordered = [...files].sort((a, b) =>
    a.filename.localeCompare(b.filename),
  );

  const definedBy = new Map<string, string>();
  const grantedToAdmin = new Set<string>();

  for (const { filename, sql } of ordered) {
    const stmts = statements(sql);
    // Defs first, so a define + blanket-grant within the SAME file both take effect
    // regardless of statement order.
    for (const stmt of stmts) {
      for (const name of permissionsDefinedInStatement(stmt)) {
        if (!definedBy.has(name)) definedBy.set(name, filename);
      }
    }
    for (const stmt of stmts) {
      const grant = adminGrantInStatement(stmt);
      if (!grant) continue;
      if (grant.blanket) {
        for (const name of definedBy.keys()) grantedToAdmin.add(name);
      } else {
        for (const name of grant.names) grantedToAdmin.add(name);
      }
    }
  }

  return [...definedBy]
    .filter(([name]) => !grantedToAdmin.has(name))
    .map(([name, filename]) => ({ filename, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

/** @description Why `read-only` is out of step with the `:read` invariant. */
export type ReadOnlyGapKind =
  'missing-read-grant' | 'non-read-grant' | 'sql-not-in-ts' | 'ts-not-in-sql';

export interface ReadOnlyGap {
  readonly filename: string | null;
  readonly kind: ReadOnlyGapKind;
  readonly name: string;
}

const READ_SUFFIX = ':read';

/**
 * @description Pure read-only check. Walks the migrations in order (same snapshot
 * semantics as {@link findAdminPermissionGaps}) and returns every way `read-only`
 * breaks the invariant "holds exactly the `*:read` permissions":
 * a defined `:read` permission never granted to it, a granted permission that is not
 * `:read`, and any difference between the SQL grant set and `tsReadOnly`
 * (`ROLE_PERMISSIONS[ROLES.READ_ONLY]`, passed in so this stays pure).
 */
export const findReadOnlyPermissionGaps = (
  files: readonly MigrationFile[],
  tsReadOnly: readonly string[],
): ReadOnlyGap[] => {
  const ordered = [...files].sort((a, b) =>
    a.filename.localeCompare(b.filename),
  );

  const definedBy = new Map<string, string>();
  const grantedBy = new Map<string, string>();

  for (const { filename, sql } of ordered) {
    const stmts = statements(sql);
    for (const stmt of stmts) {
      for (const name of permissionsDefinedInStatement(stmt)) {
        if (!definedBy.has(name)) definedBy.set(name, filename);
      }
    }
    for (const stmt of stmts) {
      const grant = roleGrantInStatement(stmt, ROLES.READ_ONLY);
      if (!grant) continue;
      const names = grant.blanket ? [...definedBy.keys()] : grant.names;
      for (const name of names) {
        if (!grantedBy.has(name)) grantedBy.set(name, filename);
      }
    }
  }

  const gaps: ReadOnlyGap[] = [];
  for (const [name, filename] of definedBy) {
    if (name.endsWith(READ_SUFFIX) && !grantedBy.has(name)) {
      gaps.push({ filename, kind: 'missing-read-grant', name });
    }
  }
  for (const [name, filename] of grantedBy) {
    if (!name.endsWith(READ_SUFFIX)) {
      gaps.push({ filename, kind: 'non-read-grant', name });
    }
  }
  const tsSet = new Set(tsReadOnly);
  for (const [name, filename] of grantedBy) {
    if (!tsSet.has(name)) gaps.push({ filename, kind: 'sql-not-in-ts', name });
  }
  for (const name of tsSet) {
    if (!grantedBy.has(name)) {
      gaps.push({ filename: null, kind: 'ts-not-in-sql', name });
    }
  }

  return gaps.sort(
    (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name),
  );
};

const readMigrations = async (): Promise<MigrationFile[]> => {
  const entries = await readdir(MIGRATIONS_DIR);
  const sqlFiles = entries.filter((f) => f.endsWith('.sql')).sort();
  return Promise.all(
    sqlFiles.map(async (filename) => ({
      filename,
      sql: await readFile(join(MIGRATIONS_DIR, filename), 'utf8'),
    })),
  );
};

const describeReadOnlyGap = (gap: ReadOnlyGap): string => {
  switch (gap.kind) {
    case 'missing-read-grant': {
      return `${gap.name} (defined in ${gap.filename}) is never granted to read-only: add a migration granting it (see 210) and add it to ROLE_PERMISSIONS[READ_ONLY]`;
    }
    case 'non-read-grant': {
      return `${gap.name} is granted to read-only in ${gap.filename} but is not a :read permission: add a migration that DELETEs it from role_permissions for read-only`;
    }
    case 'sql-not-in-ts': {
      return `${gap.name} is granted to read-only in ${gap.filename} but missing from ROLE_PERMISSIONS[READ_ONLY]: add it there or revoke it in a new migration`;
    }
    case 'ts-not-in-sql': {
      return `${gap.name} is in ROLE_PERMISSIONS[READ_ONLY] but no migration grants it to read-only: add a migration granting it, or remove it from the TS table`;
    }
  }
};

async function main(): Promise<void> {
  const files = await readMigrations();
  const gaps = findAdminPermissionGaps(files);
  const readOnlyGaps = findReadOnlyPermissionGaps(
    files,
    ROLE_PERMISSIONS[ROLES.READ_ONLY],
  );

  if (gaps.length > 0) {
    logger.fail(
      'Permissions defined by a migration but never granted to the admin role:',
    );
    logger.blank();
    for (const { filename, name } of gaps) {
      logger.detail(`${name} (defined in ${filename})`);
    }
    logger.blank();
    logger.fail(
      `${gaps.length} uncovered permission(s). Any migration that INSERTs into ` +
        `permissions must also grant the new permission to admin (see 085 for the ` +
        `pattern; databases/openthrottle/README.md § RBAC). admin must stay the full superset.`,
    );
  }

  if (readOnlyGaps.length > 0) {
    logger.fail(
      'The read-only role must hold exactly every :read permission, in SQL and in ROLE_PERMISSIONS[READ_ONLY]:',
    );
    logger.blank();
    for (const gap of readOnlyGaps) logger.detail(describeReadOnlyGap(gap));
    logger.blank();
    logger.fail(`${readOnlyGaps.length} read-only gap(s).`);
  }

  if (gaps.length > 0 || readOnlyGaps.length > 0) process.exit(1);

  logger.success(
    'admin role covers every defined permission; read-only holds exactly the :read permissions.',
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
