# `OT_` / `OPENTHROTTLE_` environment variables

Every environment variable in this monorepo that is namespaced `OPENTHROTTLE_*`
or `OT_*`, what reads it, and whether a `.env.default` ships a value for it.

Scope note: names like `OPENTHROTTLE_LEGAL_NOTICE`, `OPENTHROTTLE_GITHUB_URL`,
`OPENTHROTTLE_THEME`, `OPENTHROTTLE_WORKSPACE_MARKER`,
`OPENTHROTTLE_PLUGIN_DIR_REL`, `OPENTHROTTLE_REPO_SKILL_PATHS` and
`OPENTHROTTLE_META_DESCRIPTION` look like env vars but are **exported TypeScript
constants** (mostly in `@openthrottle/react-router-utils` and
`@openthrottle/nestjs-repositories-server`). They are not read from the environment and
are excluded below. Likewise `*_ENV` suffixed identifiers
(`OPENTHROTTLE_POSTGRES_URL_ENV`, `PLAN_RUN_OT_ROOT_ENV`) are
constants that _hold_ an env-var name.

There are four `.env.default` files that carry namespaced values:

| File                                                                                                         | Purpose                                                    |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| [`.env.default`](../../.env.default)                                                                         | Repo root — local dev for the whole workspace (6xxx ports) |
| [`applications/openthrottle-server/.env.default`](../../applications/openthrottle-server/.env.default)       | Server-only overrides                                      |
| [`applications/openthrottle-developer/.env.default`](../../applications/openthrottle-developer/.env.default) | Developer-app overrides                                    |
| [`applications/openthrottle/.env.default`](../../applications/openthrottle/.env.default)                     | Docker-compose distribution (9xxx ports)                   |

`applications/openthrottle-admin`, `-email`, `-website`, `tools/ollama-proxy` and
the generator templates have `.env.default` files with **no** namespaced vars.

---

## 1. Ports, URLs and app identity

Consumed by docker-compose (which maps them onto the un-namespaced `PORT`,
`APP_URL`, `CORS_ORIGINS`, … that the apps actually read) and by
`.claude/launch.json`.

| Variable                                                         | Used for                                                                               | Root `.env.default`            | server | developer | `applications/openthrottle`                |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------ | ------ | --------- | ------------------------------------------ |
| `OPENTHROTTLE_SERVER_PORT`                                       | NestJS API port → compose `PORT`, Dockerfile healthcheck                               | ✅ `6021`                      | —      | —         | ✅ `9021`                                  |
| `OPENTHROTTLE_SERVER_APP_URL`                                    | Public server URL → `APP_URL`                                                          | ✅ `http://localhost:6021`     | —      | —         | ✅ `http://localhost:9021`                 |
| `OPENTHROTTLE_SERVER_APP_NAME`                                   | → `APP_NAME`                                                                           | ✅                             | —      | —         | ✅                                         |
| `OPENTHROTTLE_SERVER_APP_NAME_SHORT`                             | → `APP_NAME_SHORT`                                                                     | ✅ `Server`                    | —      | —         | ✅                                         |
| `OPENTHROTTLE_SERVER_CORS_ORIGINS`                               | → `CORS_ORIGINS`                                                                       | ✅ (5 origins)                 | —      | —         | ✅                                         |
| `OPENTHROTTLE_SERVER_CORS_CREDENTIALS`                           | → `CORS_CREDENTIALS`                                                                   | ✅ `false`                     | —      | —         | ✅ `true`                                  |
| `OPENTHROTTLE_SERVER_BULLMQ_BOARD_ADMIN_USERNAME`                | Bull Board basic auth                                                                  | ❌                             | ❌     | —         | ✅ `admin` (compose falls back to `admin`) |
| `OPENTHROTTLE_SERVER_BULLMQ_BOARD_ADMIN_PASSWORD`                | Bull Board basic auth                                                                  | ❌                             | ❌     | —         | ✅ `openthrottle_password`                 |
| `OPENTHROTTLE_DEVELOPER_PORT`                                    | Developer UI port                                                                      | ✅ `6020`                      | —      | ❌        | ✅ `9020`                                  |
| `OPENTHROTTLE_DEVELOPER_API_URL_INTERNAL`                        | Server URL from inside the container                                                   | ✅ `host.docker.internal:6021` | —      | ❌        | ✅ `http://server:9021`                    |
| `OPENTHROTTLE_DEVELOPER_API_URL_EXTERNAL`                        | Server URL from the browser                                                            | ✅                             | —      | ❌        | ✅ `http://localhost:9021`                 |
| `OPENTHROTTLE_DEVELOPER_APP_NAME`                                | → `APP_NAME`                                                                           | ✅                             | —      | ❌        | ✅                                         |
| `OPENTHROTTLE_DEVELOPER_APP_NAME_SHORT`                          | → `APP_NAME_SHORT`                                                                     | ✅ `Dev`                       | —      | ❌        | ✅                                         |
| `OPENTHROTTLE_DEVELOPER_APP_URL`                                 | Own public URL                                                                         | ✅ `:6020`                     | —      | ❌        | ✅ `:9020`                                 |
| `OPENTHROTTLE_DEVELOPER_APP_URL_ADMIN`                           | Cross-app link                                                                         | ✅ `:6022`                     | —      | ❌        | ✅ `:9022`                                 |
| `OPENTHROTTLE_DEVELOPER_APP_URL_CMS`                             | Cross-app link                                                                         | ✅ `:6023`                     | —      | ❌        | ✅ `:9023`                                 |
| `OPENTHROTTLE_DEVELOPER_APP_URL_DEVELOPER`                       | Cross-app link                                                                         | ✅ `:6020`                     | —      | ❌        | ✅ `:9020`                                 |
| `OPENTHROTTLE_DEVELOPER_APP_URL_SERVER`                          | Cross-app link                                                                         | ✅ `:6021`                     | —      | ❌        | ✅ `:9021`                                 |
| `OPENTHROTTLE_DEVELOPER_APP_URL_WEBSITE`                         | Cross-app link                                                                         | ✅ `:6025`                     | —      | ❌        | ✅ `:9025`                                 |
| `OPENTHROTTLE_DEVELOPER_JWT_SECRET`                              | Developer-app session signing                                                          | ✅ (shared dev secret)         | —      | ❌        | ✅ (same dev secret)                       |
| `OPENTHROTTLE_MCP_PORT`                                          | OT MCP HTTP port                                                                       | ✅ `6026`                      | —      | —         | ✅ `9026`                                  |
| `OPENTHROTTLE_MCP_UPSTREAM_URL`                                  | MCP → server GraphQL base (compose default `http://server:$SERVER_PORT`)               | ✅ empty                       | —      | —         | ✅ empty                                   |
| `OPENTHROTTLE_API_URL`                                           | `@openthrottle/react-router-profiling` metrics endpoint; falls back to `API_URL`       | ❌                             | ❌     | ❌        | ❌                                         |
| `OPENTHROTTLE_APP_URL`                                           | Stripe checkout redirect base (`@openthrottle/nestjs-stripe`); falls back to `APP_URL` | ❌                             | ❌     | ❌        | ❌                                         |
| `OPENTHROTTLE_SERVER_VERSION` / `OPENTHROTTLE_DEVELOPER_VERSION` | Optional compose **build args** for image tags                                         | ❌                             | ❌     | ❌        | ❌                                         |

> `OPENTHROTTLE_DEVELOPER_VERSION` and `OPENTHROTTLE_SERVER_VERSION` are only
> referenced in `applications/openthrottle/README.md` prose today.

## 2. Data stores

| Variable                    | Used for                                                                                                                                                                                                                           | Defaults                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `OPENTHROTTLE_POSTGRES_URL` | Primary Postgres DSN. Precedence: `OPENTHROTTLE_POSTGRES_URL` → `POSTGRES_URL` → `POSTGRES_*` pieces. Read by `databases/migrate.ts` (the migrations image) and `@openthrottle/openthrottle-agentic-utils`.                        | ❌ — no `.env.default` ships it; the `POSTGRES_*` pieces do |
| `CMS_POSTGRES_DB`           | Name of the `cms` database on the same server as the primary (default `cms`). The migration runner derives its URL from the primary's by swapping the database, and creates it when missing. See `databases/database-registry.ts`. | ❌ — defaults to `cms`                                      |
| `CMS_POSTGRES_URL`          | Full DSN for the `cms` database; overrides `CMS_POSTGRES_DB` and the derived URL. Only needed when `cms` lives somewhere other than the primary's server.                                                                          | ❌                                                          |
| `OT_QUEUE_PREFIX`           | Explicit BullMQ Redis key prefix override (`@openthrottle/nestjs-bullmq`)                                                                                                                                                          | Commented out in server `.env.default`; code default `bull` |
| `OT_CONTAINER_PREFIX`       | Per-worktree container/queue prefix (`wt-<slug>-`), written by `setup_worktree.ts`; used as the BullMQ prefix when `OT_QUEUE_PREFIX` is unset                                                                                      | ❌ — generated per worktree                                 |

## 3. Auth and bootstrap

| Variable                                  | Used for                                                                                                                                         | Defaults                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `OPENTHROTTLE_MCP_AUTH_TOKEN`             | Bearer token the OT MCP server presents to the GraphQL API                                                                                       | ✅ root `.env.default` (empty), ✅ server `.env.default` (empty), ✅ `applications/openthrottle` (empty)     |
| `OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN`  | Token for the OT Loop BullMQ worker's GraphQL calls                                                                                              | ✅ root (empty), ✅ server (empty)                                                                           |
| `OPENTHROTTLE_WORKFLOWS_AUTH_TOKEN`       | Fallback token for the OT Loop worker and `memory-reconcile` when the worker token is unset                                                      | ❌                                                                                                           |
| `OPENTHROTTLE_AUTH_TOKEN`                 | Generic token accepted by the OT MCP server (documented in `databases/openthrottle/README.md`)                                                   | ❌                                                                                                           |
| `OPENTHROTTLE_BOOTSTRAP_USER_EMAIL`       | Seeded login user                                                                                                                                | ✅ root `developer@openthrottle.ai` (code default same)                                                      |
| `OPENTHROTTLE_BOOTSTRAP_USER_PASSWORD`    | Seeded login password                                                                                                                            | ✅ root local-dev value; **no code default** — the bootstrap scripts fail without it                         |
| `OPENTHROTTLE_BOOTSTRAP_USER_GITHUB`      | Seeded user's GitHub handle                                                                                                                      | ✅ root (empty); code default `openthrottle-developer`                                                       |
| `OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL`    | OT Loop UI verification user (role `read-only`; the job signs in as it, docs/workflows/ot-loop-job.md § 14; the hosted `bootstrap` seeds it too) | ✅ root `ui-verify@openthrottle.ai` (code default same)                                                      |
| `OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD` | Its password; the job reads it from its own env, blanked for workers                                                                             | ✅ root local-dev value; **no code default** — unset skips the user and `ui:` checks report unavailable      |
| `OPENTHROTTLE_ADMIN_URL`                  | Admin URL passed to `scripts/bootstrap-default-user.ts`; one of six required keys in `.bootstrap-secrets.local`                                  | ❌ (lives in `.bootstrap-secrets.local`)                                                                     |
| `OPENTHROTTLE_DEVELOPER_URL`              | Same, for the developer app. Also the origin the OT MCP uses for blog editor links (`<url>/blog/<postId>`)                                       | ✅ root `.env.default` `http://localhost:6020` (code default same); also a key in `.bootstrap-secrets.local` |
| `OPENTHROTTLE_GITHUB_USER`                | Forces the author/assignee handle the OT MCP writes; falls back to `GITHUB_USER`                                                                 | ❌                                                                                                           |
| `OPENTHROTTLE_GITHUB_OWNER`               | Default GitHub org for the developer app                                                                                                         | ✅ developer `.env.default` `visormatt`; code default `openthrottle`                                         |
| `OPENTHROTTLE_GITHUB_REPO`                | Default GitHub repo                                                                                                                              | ✅ developer `.env.default` `monorepo`; code default `monorepo`                                              |
| `OPENTHROTTLE_USER_CONFIG_DIR`            | Directory holding the user-global `.env` the writers fill (instead of `~/.openthrottle`); also lifts the container skip                          | ❌ (set by docker-compose for the host mount)                                                                |

`~/.openthrottle/.env` is the user-global layer the hooks read last. The server, the credential
bootstrap and `pnpm run user-env:write` fill it with the endpoint and MCP token for agents in other
checkouts. `OPENTHROTTLE_USER_CONFIG_DIR` points every writer at another directory; the Docker-native
install uses it for the host mount. A key set to an empty value in an agent's process env is never
filled from the file. Triggers, skip rules, rotation and the `serverHealth.userEnvFile` check:
[child-repo-hook-telemetry-contract.md § Who writes `~/.openthrottle/.env`](./child-repo-hook-telemetry-contract.md#who-writes-openthrottleenv).

## 4. OT MCP server

| Variable                             | Used for                                                                                       | Defaults                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `OT_MCP_HTTP_PORT`                   | HTTP transport port (Dockerfile healthcheck)                                                   | ❌; code default `6026`                                      |
| `OT_MCP_HTTP_URL`                    | Endpoint used by `scripts/verify-openthrottle-mcp-env.ts`                                      | ❌                                                           |
| `OT_MCP_AUTH_TOKEN_ENV_FILE`         | Path to the `.env` file the launcher recorded, re-read for token rotation                      | ❌ (set by the launcher)                                     |
| `OT_MCP_TOKEN_REFRESH_MS`            | Throttle for re-reading that file; `0` disables                                                | ❌; code default `5000`                                      |
| `OPENTHROTTLE_DEVELOPER_URL`         | Developer app origin for blog editor links in write results; falls back to `APP_URL_DEVELOPER` | ✅ root `.env.default`; code default `http://localhost:6020` |
| `OT_MCP_TOKEN`                       | Token passed through to child agent MCP env                                                    | ❌                                                           |
| `OT_MCP_ALLOW_NO_TOKEN`              | `1` = let the env verifier pass with no token                                                  | ❌                                                           |
| `OT_MCP_SKIP_PREFLIGHT`              | `1` = skip the HTTP preflight on boot                                                          | ❌                                                           |
| `OT_MCP_RESOLVE_ONLY`                | Non-empty = `run-openthrottle-mcp.ts` resolves the target and exits                            | ❌                                                           |
| `OT_MCP_TARGET`                      | `worktree` prefers this worktree's server over the main checkout                               | ❌                                                           |
| `OPENTHROTTLE_MCP_WORKSPACE_PATH`    | Workspace the stdio transport reports (plan↔repo linking)                                      | ❌                                                           |
| `OPENTHROTTLE_GRAPHQL_URL`           | GraphQL endpoint for `@openthrottle/agentic-hooks`                                             | ❌                                                           |
| `OPENTHROTTLE_WORKER_GRAPHQL_URL`    | GraphQL endpoint override for the OT Loop worker                                               | Commented out in server `.env.default`                       |
| `OPENTHROTTLE_WORKFLOWS_GRAPHQL_URL` | Fallback GraphQL endpoint for the OT Loop worker and `memory-reconcile`                        | ❌                                                           |

## 5. Agent CLI drivers

Binary overrides — each names the executable for one driver; unset (or blank) means
"resolve from `PATH`". None have `.env.default` entries.

One rule (`resolveDriverBinary` in `@openthrottle/openthrottle-drivers`) applies on every
surface that spawns a CLI: agent discovery and version probes, chat, install/update, and the
run engine behind plan runs (the OT Loop job) and scheduled agent jobs. The
run engine reads the override from the parent's env — the server's `process.env` plus any
per-run `env` — so a stub named here is the binary a run actually spawns. The child itself
does not get that env: see [Agent child environment](#agent-child-environment).

| Variable                        | Driver              |
| ------------------------------- | ------------------- |
| `OPENTHROTTLE_CLAUDE_BIN`       | `claude`            |
| `OPENTHROTTLE_CODEX_BIN`        | `codex`             |
| `OPENTHROTTLE_CURSOR_AGENT_BIN` | `cursor-agent`      |
| `OPENTHROTTLE_GROK_BIN`         | `grok`              |
| `OPENTHROTTLE_OPENCODE_BIN`     | `opencode`          |
| `OPENTHROTTLE_ANTIGRAVITY_BIN`  | `agy` (antigravity) |

| Variable                         | Used for                                          | Defaults                         |
| -------------------------------- | ------------------------------------------------- | -------------------------------- |
| `OPENTHROTTLE_CLAUDE_CONFIG_DIR` | `CLAUDE_CONFIG_DIR` handed to spawned Claude runs | ❌                               |
| `OT_AGENT_CLI_INSTALL_ENABLED`   | Gates server-side install/update of agent CLIs    | ✅ server `.env.default` `false` |
| `OPENTHROTTLE_AGENT_DEV_CWD`     | Dev-only cwd override for chat streams            | ❌                               |

### Agent child environment

A headless agent CLI — an OT Loop plan run, a scheduled agent job or a job-run / lifecycle hook agent — **does not
inherit the server's environment.** The drivers engine (`buildAllowlistedChildEnv` in
`@openthrottle/openthrottle-drivers`) builds the child env from an allowlist:

1. **Base keys**: `HOME`, `LANG`, `LC_ALL`, `LOGNAME`, `PATH`, `SHELL`, `TERM`, `TMPDIR`, `USER`.
2. **The driver's host-login keys** (`AgentDriver.hostEnv`, the same list the chat adapters use):
   claude `ANTHROPIC_API_KEY`, `CLAUDE_CONFIG_DIR`; codex `CODEX_HOME`; grok `XAI_API_KEY`;
   antigravity `AGY_ADC_AUTH`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `GOOGLE_APPLICATION_CREDENTIALS`,
   `GOOGLE_CLOUD_LOCATION`, `GOOGLE_CLOUD_PROJECT`; cursor `CURSOR_*`, `AGENT_CLI_CREDENTIAL_STORE`,
   `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `XDG_CACHE_HOME`, `XDG_CONFIG_HOME`; opencode none.
3. **The install's passthrough list**, `OPENTHROTTLE_AGENT_ENV_PASSTHROUGH` (below).
4. **The run's explicit env**, which wins: OT Loop passes its run identity and sets its OT
   credentials to empty strings; scheduled jobs and hook agents add nothing.

Everything else (database passwords, JWT secrets, provider, cloud and GitHub tokens) is dropped.
The engine logs the **names** of the dropped variables, never their values, once per run, at
debug level on the run's `DriverLogger`.

| Variable                             | Used for                                                                                                                                                                                                | Defaults                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `OPENTHROTTLE_AGENT_ENV_PASSTHROUGH` | Extra host variables every agent child gets, as a comma- or whitespace-separated list of **exact names** (`GH_TOKEN,NX_DAEMON,HTTPS_PROXY`). Wildcards and malformed entries (`NX_*`, `*`) are refused. | Commented out in server `.env.default`; unset → none |

The run's explicit env still wins over a passthrough entry, so naming `OPENTHROTTLE_MCP_AUTH_TOKEN`
here does not hand OT Loop workers a token: they keep the blank.

**How an agent child still reaches OT.** None of the OT endpoint or token keys are on the
allowlist, so the hooks inside a headless agent in a foreign checkout find OpenThrottle only
through `~/.openthrottle/.env`. The server, the credential bootstrap and `pnpm run user-env:write`
keep that file filled, and `serverHealth.userEnvFile` says whether it works:
[§ Who writes `~/.openthrottle/.env`](./child-repo-hook-telemetry-contract.md#who-writes-openthrottleenv).
OT Loop's blanks are terminal: the hooks never fill a key that is present but empty from that file.

**Operator migration note.** Before this change every headless run inherited the whole server
env. If your agent runs relied on something outside the lists above, name it explicitly:

- `GH_TOKEN` / `GITHUB_TOKEN` — an agent that runs `gh` without a keychain login.
- `NX_*` — name each one you need (`NX_DAEMON`, `NX_NO_CLOUD`, …); there is no wildcard.
- Proxy and TLS variables (`HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `NODE_EXTRA_CA_CERTS`,
  `SSL_CERT_FILE`) for drivers other than cursor, which already admits the proxy trio.
- `SSH_AUTH_SOCK` — an agent that pushes over SSH.

Every name you add is a variable a prompt-injected agent can read; webhook-triggered jobs run
attacker-authored text ([webhook-triggered-agent-jobs.md](../openthrottle/webhook-triggered-agent-jobs.md), T4).

### Agent discovery cache (all read in `agent-discovery.service.ts`, none in `.env.default`)

| Variable                       | Used for                                                                                                                                                                                                                 | Code default |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| `AGENT_DISCOVERY_CACHE_TTL_MS` | Soft TTL of the agent-CLI discovery snapshot; past it the snapshot is served stale while one background sweep refreshes it                                                                                               | `60000`      |
| `AGENT_DISCOVERY_HARD_TTL_MS`  | Hard TTL; past it the next request blocks on a fresh sweep. Clamped up to the soft TTL                                                                                                                                   | `600000`     |
| `AGENT_DISCOVERY_WARM_ON_BOOT` | Fire one non-blocking sweep at server bootstrap (retried once if a probe timed out) so the first home load never blocks on a cold sweep. `0`/`false`/`no`/`off` disables; unset is off under `NODE_ENV=test` or `VITEST` | on           |

### Agent run bounds (read in `cursor-agent/teardown.ts` unless noted, none in `.env.default`)

| Variable                                      | Used for                                                                                                             | Code default                |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `OPENTHROTTLE_AGENT_IDLE_TIMEOUT_MS`          | Per-agent no-output timeout                                                                                          | `120000`                    |
| `OPENTHROTTLE_AGENT_WALLCLOCK_TIMEOUT_MS`     | Per-agent wall-clock cap                                                                                             | `900000`                    |
| `OPENTHROTTLE_ANTIGRAVITY_STARTUP_TIMEOUT_MS` | agy only, in `antigravity/antigravity.ts`: silence allowed before agy starts replying (never below the idle timeout) | `300000`                    |
| `OPENTHROTTLE_AGENT_KILL_GRACE_MS`            | SIGTERM → SIGKILL grace                                                                                              | `5000`                      |
| `OPENTHROTTLE_AGENT_SESSION_TIMEOUT_MS`       | Timeout for minting a CLI session                                                                                    | `30000`                     |
| `OPENTHROTTLE_CHAT_IDLE_TIMEOUT_MS`           | Chat-stream orchestrator backstop                                                                                    | agent idle + `30000` margin |

## 6. Plans, runs and workspaces

| Variable                                  | Used for                                                                                                                                                                          | Defaults                                                                                                   |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `OPENTHROTTLE_WORKSPACES_DIR`             | Host directory bind-mounted to `/workspaces`                                                                                                                                      | ✅ root (empty), ✅ `applications/openthrottle` `/tmp/workspaces`; compose falls back to `/tmp/workspaces` |
| `OPENTHROTTLE_HOST_WORKSPACES_DIR`        | Host-side path handed into the container so it can translate paths                                                                                                                | ❌ — derived in compose from `OPENTHROTTLE_WORKSPACES_DIR`                                                 |
| `OPENTHROTTLE_CONTAINER_WORKSPACES_DIR`   | Container-side counterpart                                                                                                                                                        | ❌ — hard-set to `/workspaces` in compose                                                                  |
| `OPENTHROTTLE_WORKSPACE_ROOTS`            | Comma-separated allowlist for repo discovery / directory browsing. **Empty by default = discovery disabled.**                                                                     | ❌ (deliberately opt-in)                                                                                   |
| `OPENTHROTTLE_ALLOWED_WORKING_DIRS`       | Allowlist of directory prefixes a plan run may use as cwd                                                                                                                         | ❌                                                                                                         |
| `OPENTHROTTLE_CHECKOUT_ROOT`              | Where `git clone` from the UI writes; cloning is refused when unset                                                                                                               | Commented out in root `.env.default` (`~/OpenThrottle/repositories`)                                       |
| `OPENTHROTTLE_NATIVE_PICKER`              | Force the native OS folder dialog on/off; unset = auto-detect                                                                                                                     | ❌                                                                                                         |
| `OPENTHROTTLE_DEFAULT_RUN_KIND`           | Historical `spawn` rollback knob — **removed**, referenced only in a code comment                                                                                                 | ❌                                                                                                         |
| `OPENTHROTTLE_PLAN_RUN_DRIVER`            | Default agent driver for a plan run (`cursor`)                                                                                                                                    |
| `OPENTHROTTLE_PLAN_RUN_ITERATION_TIMEOUT` | Default per-attempt agent timeout, in seconds                                                                                                                                     |
| `OPENTHROTTLE_PLAN_RUN_MODEL`             | Default model id for a plan run (`auto`)                                                                                                                                          |
| `OPENTHROTTLE_PLAN_RUN_WORKTREE_BASE`     | Base branch a finished plan run opens its PR against                                                                                                                              |
| `OPENTHROTTLE_PLAN_RUN_OT_ROOT`           | Explicit OpenThrottle monorepo root for a foreign cwd                                                                                                                             |
| `OPENTHROTTLE_PLAN_RUN_DEBUG`             | Plan-run debug shim (`1`, `verbose`)                                                                                                                                              |
| `OPENTHROTTLE_PLAN_RUN_VERBOSE`           | Noisiest plan-run debug lines                                                                                                                                                     |
| `OPENTHROTTLE_LIFECYCLE_HOOKS_CHILD_JOBS` | Enables lifecycle-hook child jobs                                                                                                                                                 | Commented out in root `.env.default`                                                                       |
| `OPENTHROTTLE_HOOK_PLUGIN_ENABLED`        | Injects the OT hook plugin into child agents                                                                                                                                      | ❌; code default **on** (only explicit falsy disables)                                                     |
| `OPENTHROTTLE_HOOK_PLUGIN_DIR`            | Override for the plugin payload dir                                                                                                                                               | ❌; defaults to `<ot-root>/plugin`                                                                         |
| `OPENTHROTTLE_PERSONAL_SKILLS_ENABLED`    | Injects personal skills into foreign workspaces                                                                                                                                   | ❌; code default **off** (opt-in)                                                                          |
| `OPENTHROTTLE_PERSONAL_SKILLS_DIR`        | Personal skills directory override                                                                                                                                                | ❌                                                                                                         |
| `OPENTHROTTLE_FOREIGN_SKILL_LEDGER_DIR`   | Where the foreign-skill-injection ledger is written                                                                                                                               | ❌                                                                                                         |
| `OT_RUN_OUTCOME`                          | **Not an env var** — a sentinel line (`OT_RUN_OUTCOME: completed\|no_op`) an agent prints in its output so the scheduled-jobs processor can classify the run                      | n/a                                                                                                        |
| `OT_SCHEDULED_JOBS_OWNER`                 | Whether this checkout registers repeatable BullMQ jobs (all of them, not just scheduled agent jobs); else inferred from `OT_WORKTREE_DB` (`shared` = no, `isolated`/absent = yes) | ❌                                                                                                         |
| `OT_BACKUP_OWNER`                         | Whether this checkout schedules database backups (highest-precedence override); else the shared repeatables-owner resolver (`OT_SCHEDULED_JOBS_OWNER`, then `OT_WORKTREE_DB`)     | ❌                                                                                                         |

## 7. Worktrees

Driven by `skills/ot-worktree/scripts/*` and `scripts/setup_worktree.ts`.

| Variable                                    | Used for                                                                           | Defaults                                           |
| ------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------- |
| `OPENTHROTTLE_WORKTREE_ROOT`                | Root for git worktrees; OT organizes `<org>/<repo>/<worktree>` beneath it          | ✅ root `.env.default` `~/.openthrottle/worktrees` |
| `OPENTHROTTLE_WORKTREE_BRANCH_PREFIX`       | Branch prefix for new worktrees                                                    | ❌; script default `openthrottle/`                 |
| `OPENTHROTTLE_SOURCE_REPO`                  | Source repo path, exported by `provision.sh`                                       | ❌ (derived)                                       |
| `OPENTHROTTLE_WORKTREE_PATH`                | Worktree path, exported by `provision.sh`; also read by `teardown_worktree.ts`     | ❌; falls back to `process.cwd()`                  |
| `OPENTHROTTLE_WORKTREE_NAME`                | Worktree basename, exported by `provision.sh`                                      | ❌ (derived)                                       |
| `OPENTHROTTLE_WORKTREE_SETUP`               | `0` skips provisioning (also honours `CLAUDE_WORKTREE_SETUP`)                      | ❌; default `1`                                    |
| `OPENTHROTTLE_WORKTREE_PROVISION`           | Path to the provision hook                                                         | ❌; default `.worktree/provision.sh`               |
| `OPENTHROTTLE_WORKTREE_TEARDOWN`            | Path to the teardown hook                                                          | ❌; default `.worktree/teardown.sh`                |
| `OPENTHROTTLE_WORKTREE_HEAL`                | Path to the optional heal (backfill) hook                                          | ❌; default `.worktree/heal.sh`                    |
| `OPENTHROTTLE_WORKTREE_OWN_DB`              | `1` asks the provisioner for the worktree's own database (`worktree:new --own-db`) | ❌; unset                                          |
| `OPENTHROTTLE_WORKTREE_REAPER_DRY_RUN`      | `false` lets the plan-run worktree reaper remove; otherwise it only reports        | ❌; dry run                                        |
| `OT_WORKTREE_DB`                            | Which database a checkout uses: `shared`, `isolated`; absent = primary             | ❌ (written by provision/heal)                     |
| `OPENTHROTTLE_WORKTREE_PROVISIONED_MARKERS` | Space-separated files that mark a worktree as provisioned                          | ❌; default `.env`                                 |
| `OPENTHROTTLE_WORKTREE_SCRIPT_DIR`          | Script-local variable inside `create.sh`, not user-facing                          | n/a                                                |
| `OT_PORT_BASE`                              | Base port allocated per worktree (cached in the worktree)                          | ❌ (allocated)                                     |
| `OT_PORT_DEVELOPER`                         | Override for the developer port                                                    | ❌; `base`                                         |
| `OT_PORT_SERVER`                            | Override                                                                           | ❌; `base + 1`                                     |
| `OT_PORT_ADMIN`                             | Override                                                                           | ❌; `base + 2`                                     |
| `OT_PORT_CMS`                               | Override                                                                           | ❌; `base + 3`                                     |
| `OT_PORT_EMAIL`                             | Override                                                                           | ❌; `base + 4`                                     |
| `OT_PORT_WEBSITE`                           | Override                                                                           | ❌; `base + 5`                                     |
| `OT_PORT_MCP`                               | Override                                                                           | ❌; `base + 6`                                     |

## 8. Logging

| Variable                      | Used for                                                                                                     | Defaults                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `OT_SERVER_DEV_JSONL_LOGGING` | Registers `@openthrottle/nestjs-logging` for dev end-to-end checks                                           | ✅ server `.env.default` `"true"`; code default off                                               |
| `OT_SERVER_DEV_JSONL_LOG_DIR` | Directory for those JSONL files                                                                              | Commented out in server `.env.default`; default `.openthrottle/server-logs` under `process.cwd()` |
| `OT_BULLMQ_RUN_OUTPUT_DIR`    | Run-output directory for the log-tail API — **design doc explicitly calls this name stale**; not implemented | ❌                                                                                                |

`@openthrottle/nestjs-logging` documents a further set of knobs in its README.
They are **package-level config a consuming app must wire through
`ConfigService`** — no app in this repo reads them today, and none appear in any
`.env.default`:

- `OT_LOG_DIRECTORY` — directory for `*.jsonl` files (required by the module options)
- `OT_LOG_WS_ENABLED` — `true` enables the logging Socket.IO namespace
- `OT_LOG_WS_NAMESPACE` — namespace path override (default `/ot-logging`)
- `OT_LOG_WS_MAX_PENDING` — per-socket pending buffer before oldest lines drop
- `OT_LOG_WS_TOKEN` — suggested handshake-auth secret for production
- `OT_LOG_MAX_REPLAY_LINES` — cap for `logs.history` / `logs.tail` / `logs.replay`
- `OT_LOG_MAX_REPLAY_BYTES` — approximate max bytes read per tail/replay window

## 9. Release / publishing scripts

Read only by `scripts/gcs-docker-upload.ts`. None are in a `.env.default`.

| Variable                          | Used for                                           |
| --------------------------------- | -------------------------------------------------- |
| `OPENTHROTTLE_CONFIRM_PRODUCTION` | Must be `yes` to target the production GCP project |
| `OPENTHROTTLE_DRY_RUN`            | `1` prints the actions instead of running them     |
| `OPENTHROTTLE_REGISTRY_PREFIX`    | Container registry prefix override                 |

---

## Defaults checklist — at a glance

**Shipped in the root `.env.default`** (30 active): `OPENTHROTTLE_BOOTSTRAP_USER_EMAIL`,
`OPENTHROTTLE_BOOTSTRAP_USER_GITHUB`, `OPENTHROTTLE_BOOTSTRAP_USER_PASSWORD`,
`OPENTHROTTLE_BOOTSTRAP_UI_USER_EMAIL`, `OPENTHROTTLE_BOOTSTRAP_UI_USER_PASSWORD`,
`OPENTHROTTLE_MCP_AUTH_TOKEN`, `OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN`,
`OPENTHROTTLE_WORKTREE_ROOT`, `OPENTHROTTLE_DEVELOPER_API_URL_EXTERNAL`,
`OPENTHROTTLE_DEVELOPER_API_URL_INTERNAL`, `OPENTHROTTLE_DEVELOPER_APP_NAME`,
`OPENTHROTTLE_DEVELOPER_APP_NAME_SHORT`, `OPENTHROTTLE_DEVELOPER_APP_URL`,
`OPENTHROTTLE_DEVELOPER_APP_URL_{ADMIN,CMS,DEVELOPER,EMAIL,SERVER,WEBSITE}`,
`OPENTHROTTLE_DEVELOPER_JWT_SECRET`, `OPENTHROTTLE_DEVELOPER_PORT`,
`OPENTHROTTLE_SERVER_APP_NAME`, `OPENTHROTTLE_SERVER_APP_NAME_SHORT`,
`OPENTHROTTLE_SERVER_APP_URL`, `OPENTHROTTLE_SERVER_CORS_CREDENTIALS`,
`OPENTHROTTLE_SERVER_CORS_ORIGINS`, `OPENTHROTTLE_SERVER_PORT`,
`OPENTHROTTLE_MCP_PORT`, `OPENTHROTTLE_MCP_UPSTREAM_URL`,
`OPENTHROTTLE_WORKSPACES_DIR`.
Commented out (documented but inactive): `OPENTHROTTLE_CHECKOUT_ROOT`,
`OPENTHROTTLE_PLAN_RUN_DRIVER`, `OPENTHROTTLE_PLAN_RUN_ITERATION_TIMEOUT`, `OPENTHROTTLE_PLAN_RUN_MODEL`, `OPENTHROTTLE_PLAN_RUN_WORKTREE_BASE`, `OPENTHROTTLE_PLAN_RUN_OT_ROOT`, `OPENTHROTTLE_PLAN_RUN_VERBOSE`, `OPENTHROTTLE_LIFECYCLE_HOOKS_CHILD_JOBS`.

**Shipped in `applications/openthrottle-server/.env.default`** (5 active):
`OPENTHROTTLE_MCP_AUTH_TOKEN`, `OPENTHROTTLE_WORKER_GRAPHQL_AUTH_TOKEN`,
`OT_AGENT_CLI_INSTALL_ENABLED`, `OPENTHROTTLE_PLAN_RUN_DEBUG`,
`OT_SERVER_DEV_JSONL_LOGGING`.
Commented out: `OPENTHROTTLE_WORKER_GRAPHQL_URL`, `OT_SERVER_DEV_JSONL_LOG_DIR`,
`OT_QUEUE_PREFIX`, `OPENTHROTTLE_AGENT_ENV_PASSTHROUGH`.

**Shipped in `applications/openthrottle-developer/.env.default`** (2):
`OPENTHROTTLE_GITHUB_OWNER`, `OPENTHROTTLE_GITHUB_REPO`.

**Shipped in `applications/openthrottle/.env.default`** (25): the same
port/URL/identity set as the root file but on 9xxx ports, plus
`OPENTHROTTLE_SERVER_BULLMQ_BOARD_ADMIN_USERNAME` /
`OPENTHROTTLE_SERVER_BULLMQ_BOARD_ADMIN_PASSWORD` and
`OPENTHROTTLE_WORKSPACES_DIR=/tmp/workspaces`.

**No `.env.default` anywhere** — every variable in sections 4–9 not listed above.
Most are optional overrides with sane code defaults; the ones worth calling out
because they are _required_ for the feature to work at all:

- `OPENTHROTTLE_WORKSPACE_ROOTS` — repo discovery returns empty until set
- `OPENTHROTTLE_CHECKOUT_ROOT` — cloning from the UI is refused until set
- `OPENTHROTTLE_POSTGRES_URL` — unless the `POSTGRES_*` pieces are supplied
- `OPENTHROTTLE_ADMIN_URL` / `OPENTHROTTLE_DEVELOPER_URL` — required keys in
  `.bootstrap-secrets.local`, never in a `.env.default`
- `OT_LOG_DIRECTORY` — required by `@openthrottle/nestjs-logging` if that module
  is ever wired into an app
