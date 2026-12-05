/**
 * @description One-shot provisioning entry for the Docker-native install, run from
 * the already-published `openthrottle/server` image (so there is no separate
 * `bootstrap` image to build/publish/pull). Creates the default login user and,
 * seeds the read-only UI verification user the OT Loop job signs in as (skipped with a
 * warning when OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD is empty) and, when
 * OPENTHROTTLE_MCP_AUTH_TOKEN / OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN are set,
 * upserts matching `ot_sa` service-account credentials. Idempotent.
 *
 * Compose runs it via a `command` override on the server image:
 *   command: ["-r", "dotenv/config", "build/src/bootstrap.js"]
 *
 * Mirrors the host scripts scripts/bootstrap-default-user.ts and
 * scripts/bootstrap-service-account-credentials.ts (host `setup.sh` /
 * `pnpm run database:bootstrap-service-accounts` still use those). Keep the three
 * in sync (the default user, the UI verification user and the service accounts);
 * DRY-ing them behind a shared @openthrottle/nestjs-repositories-server export is a
 * tracked follow-up.
 */
import { ROLES } from '@openthrottle/nestjs-rbac';
import {
  getOpenThrottleTypeOrmOptions,
  hashPassword,
  Role,
  RolesRepository,
  ServiceAccount,
  ServiceAccountCredential,
  ServiceAccountCredentialsRepository,
  User,
  UsersRepository,
} from '@openthrottle/nestjs-repositories-server';
import {
  UI_CREDENTIAL_ENV_KEYS,
  UI_DEFAULT_EMAIL,
} from '@openthrottle/openthrottle-agentic-loop';
import { DataSource } from 'typeorm';

const USER_EMAIL: string = process.env.OPENTHROTTLE_BOOTSTRAP_USER_EMAIL?.trim() || 'developer@openthrottle.ai'; // prettier-ignore
const USER_GITHUB: string = process.env.OPENTHROTTLE_BOOTSTRAP_USER_GITHUB?.trim() || 'openthrottle-developer'; // prettier-ignore
// No source default for the password: a literal here would be a known admin
// login for every Docker-native install that forgot to set one.
const USER_PASSWORD: string = process.env.OPENTHROTTLE_BOOTSTRAP_USER_PASSWORD?.trim() ?? ''; // prettier-ignore

const UI_USER_EMAIL: string = process.env[UI_CREDENTIAL_ENV_KEYS.EMAIL]?.trim() || UI_DEFAULT_EMAIL; // prettier-ignore
// Empty means "no UI user": hosted installs without one just report `ui:` checks unavailable.
const UI_USER_PASSWORD: string = process.env[UI_CREDENTIAL_ENV_KEYS.PASSWORD]?.trim() ?? ''; // prettier-ignore
const UI_USER_GITHUB = 'openthrottle-ui-verify';

const ROLE_NAMES = [ROLES.ADMIN, ROLES.USER, ROLES.VIEWER] as const;

const BOOTSTRAP_ACCOUNTS = [
  { envVar: 'OPENTHROTTLE_MCP_AUTH_TOKEN', label: 'bootstrap-openthrottle-mcp', name: 'openthrottle-mcp' }, // prettier-ignore
  { envVar: 'OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN', label: 'bootstrap-plan-runner', name: 'plan-runner' }, // prettier-ignore
] as const;

async function ensureDefaultUser(
  usersRepository: UsersRepository,
): Promise<User> {
  const existing = await usersRepository.findByEmail(USER_EMAIL);

  if (existing == null) {
    const created = await usersRepository.create({
      email: USER_EMAIL,
      githubUsername: USER_GITHUB,
      passwordHash: await hashPassword(USER_PASSWORD),
    });

    console.log(`Created user ${USER_EMAIL} (${created.id}).`);

    return created;
  }

  if (existing.passwordHash == null) {
    const updated = await usersRepository.update(existing.id, {
      passwordHash: await hashPassword(USER_PASSWORD),
    });

    console.log(`Set default password for existing user ${USER_EMAIL}.`);

    return updated;
  }

  console.log(
    `Skip create: ${USER_EMAIL} already exists (password unchanged).`,
  );

  return existing;
}

async function ensureAllRoles(
  rolesRepository: RolesRepository,
  userId: string,
): Promise<void> {
  for (const roleName of ROLE_NAMES) {
    // eslint-disable-next-line no-await-in-loop -- assignments mutate the same user row; run in order
    const role = await rolesRepository.findByName(roleName);
    if (role == null) {
      throw new Error(`Missing role "${roleName}". Apply migrations first.`);
    }

    // eslint-disable-next-line no-await-in-loop -- see above
    await rolesRepository.assignRoleToUser(userId, role.id);
    console.log(`Role ${roleName}: assigned.`);
  }
}

/**
 * @description Create the UI verification user, or reset its password to the env value, and
 * assign it the `read-only` role only. Refuses an email equal to the default user's: that would
 * make the admin login read-only. An absent password skips with a warning, never a failure.
 */
async function ensureUiVerifyUser(
  usersRepository: UsersRepository,
  rolesRepository: RolesRepository,
): Promise<void> {
  if (UI_USER_PASSWORD === '') {
    console.warn(
      `${UI_CREDENTIAL_ENV_KEYS.PASSWORD} is not set: skipped the UI verification user (OT Loop \`ui:\` checks report unavailable).`,
    );
    return;
  }

  if (UI_USER_EMAIL.toLowerCase() === USER_EMAIL.toLowerCase()) {
    throw new Error(
      `${UI_CREDENTIAL_ENV_KEYS.EMAIL} must differ from the default user's email (${USER_EMAIL}).`,
    );
  }

  const role = await rolesRepository.findByName(ROLES.READ_ONLY);
  if (role == null) {
    throw new Error(
      `Missing role "${ROLES.READ_ONLY}". Apply migrations first.`,
    );
  }

  const passwordHash = await hashPassword(UI_USER_PASSWORD);
  const existing = await usersRepository.findByEmail(UI_USER_EMAIL);
  let user: User;

  if (existing == null) {
    user = await usersRepository.create({
      email: UI_USER_EMAIL,
      githubUsername: UI_USER_GITHUB,
      passwordHash,
    });
  } else {
    user = await usersRepository.update(existing.id, { passwordHash });
  }

  await rolesRepository.assignRoleToUser(user.id, role.id);
  console.log(`UI verification user ready: ${UI_USER_EMAIL} (read-only).`);
}

async function provisionServiceAccount(
  dataSource: DataSource,
  serviceAccountCredentialsRepository: ServiceAccountCredentialsRepository,
  account: (typeof BOOTSTRAP_ACCOUNTS)[number],
): Promise<void> {
  const row = await dataSource
    .getRepository(ServiceAccount)
    .findOne({ where: { name: account.name } });

  if (row == null) {
    throw new Error(
      `Missing service account "${account.name}". Apply migrations first.`,
    );
  }

  const token = (process.env[account.envVar] ?? '').trim();
  if (token === '') {
    console.log(
      `Skip ${account.name}: ${account.envVar} not set (no machine token to provision).`,
    );
    return;
  }

  const result =
    await serviceAccountCredentialsRepository.upsertCredentialForToken({
      label: account.label,
      serviceAccountId: row.id,
      token,
    });
  if (result == null) {
    throw new Error(
      `Failed to provision ${account.name}: service account missing or disabled.`,
    );
  }

  let detail = `${result.action} credential`;
  if (result.action === 'noop') {
    detail = 'credential already matches (no change)';
  }

  console.log(`${account.name}: ${detail} from ${account.envVar}.`);
}

async function main(): Promise<void> {
  if (USER_PASSWORD === '') {
    throw new Error(
      `OPENTHROTTLE_BOOTSTRAP_USER_PASSWORD is not set. Set it in .env (env_file for the compose bootstrap service), then re-run.`,
    );
  }

  const dataSource = new DataSource(getOpenThrottleTypeOrmOptions());
  await dataSource.initialize();

  try {
    const userRepository = dataSource.getRepository(User);
    const usersRepository = new UsersRepository(userRepository);
    const rolesRepository = new RolesRepository(
      dataSource.getRepository(Role),
      userRepository,
      dataSource.getRepository(ServiceAccount),
    );
    const serviceAccountCredentialsRepository =
      new ServiceAccountCredentialsRepository(
        dataSource.getRepository(ServiceAccountCredential),
        dataSource.getRepository(ServiceAccount),
      );

    console.log(
      '🔐 OpenThrottle bootstrap — default user + UI user + service accounts',
    );
    const user = await ensureDefaultUser(usersRepository);
    await ensureAllRoles(rolesRepository, user.id);
    await ensureUiVerifyUser(usersRepository, rolesRepository);
    for (const account of BOOTSTRAP_ACCOUNTS) {
      // eslint-disable-next-line no-await-in-loop -- provision sequentially for readable logs
      await provisionServiceAccount(
        dataSource,
        serviceAccountCredentialsRepository,
        account,
      );
    }

    console.log(`✅ bootstrap complete — login: ${USER_EMAIL}`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
