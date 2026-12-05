-- Seed the read-only RBAC role for the OT Loop job's UI verification user.
-- Why: the job signed in to the app as the seeded admin user, so the Playwright storageState a
-- worker uses for `ui:` verification was a write-capable session (docs/workflows/ot-loop-job.md
-- § 14, Auth). A user holding read-only gets a login token with the read-only claim, and the
-- global auth guard refuses every GraphQL mutation and non-GET REST call made with it
-- (READ_ONLY_CREDENTIAL). The role grants every *:read permission so the session can read the
-- whole app. scripts/bootstrap-default-user.ts seeds the user that holds it.
-- Keeps the DB in sync with @openthrottle/nestjs-rbac ROLES (READ_ONLY = 'read-only') and
-- ROLE_PERMISSIONS. No new permission, so the admin superset contract is unaffected.
-- Applied once via the schema_migrations ledger, and idempotent (NOT EXISTS / ON CONFLICT DO NOTHING).

INSERT INTO
    roles (id, name, description)
SELECT gen_random_uuid (), 'read-only', 'Reads everything; every login token is read-only (writes refused)'
WHERE
    NOT EXISTS (
        SELECT 1
        FROM roles
        WHERE
            name = 'read-only'
    );

-- Grant the read-only role every read permission
INSERT INTO
    role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
    CROSS JOIN permissions p
WHERE
    r.name = 'read-only'
    AND p.name IN (
        'code:read',
        'flags:read',
        'plans:read',
        'schedules:read',
        'settings:read',
        'users:read'
    )
ON CONFLICT DO NOTHING;
