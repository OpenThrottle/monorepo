# Scheduled job: daily @openthrottleai media render

Created through the OpenThrottle MCP scheduling tools (`OPENTHROTTLE_MCP_TOOLSETS=scheduling`).
It has `allowedCommands`, so it always lands at `approvalState=pending` and does not fire until a
human approves it in the developer app. The prompt and settings below are the reviewed copy:
change them here first.

| Setting              | Value                                                                           |
| -------------------- | ------------------------------------------------------------------------------- |
| name                 | `@openthrottleai media render`                                                  |
| driverId             | `claude`                                                                        |
| model                | `sonnet` (the cheap tier: the job only runs one command)                        |
| scheduleKind         | `cron`                                                                          |
| cronPattern          | `30 6 * * *` (daily, after the Monday 06:00 refill, before the 07:00 poster)    |
| timezone             | `America/Los_Angeles`                                                           |
| misfirePolicy        | `skip` (tomorrow's fire renders whatever today's missed)                        |
| timeoutMs            | `1800000` (30 minutes: the first render of a day rebuilds both apps)            |
| repositoryCheckoutId | a **dedicated** OpenThrottle checkout on `main` that serves nothing (see below) |
| allowedCommands      | `pnpm run social:media-render`, `pnpm run social:media-render *`                |

**Use its own checkout, never the one serving your stack.** `social:media-render` builds
`openthrottle-server` and `openthrottle-developer` with `nx`, which rewrites `build/` in the checkout
it runs in. A server started with `node ./build/src/main.js` in that checkout loses its build
mid-run. Keep that checkout on the same `main` commit as the poster's checkout. An asset's
`specHash` includes the git tree hashes of `applications/openthrottle-developer` and
`packages/openthrottle-showroom` at `HEAD`. If the two checkouts differ in either tree, the poster
reads the asset as `stale`, refuses the post, and the next render makes it again.

Prerequisites:

- this package merged to `main` in that checkout
- `OPENTHROTTLE_SOCIAL_PLAN_ID` in `~/.openthrottle/.env`
- Postgres and Redis up (`pnpm run database:start`)
- Playwright's Chromium and `ffmpeg` installed

It needs no X credentials: rendering never calls X.

Run-now refuses a pending job, so approve it first. Then fire it once with run-now using the
**dry-run prompt** (the same text with ` -- --dry-run` after the command) and check its run
history. Then switch to the real prompt, which sends the job back for one more approval.

## Prompt

```text
You are the scheduled media renderer for the @openthrottleai X account. Run exactly this one command from the repository root, and nothing else:

pnpm run social:media-render

Do not write, edit, compose or post anything yourself. Do not change any file, task or plan, and do not retry the command. It is idempotent: it skips every asset that is already current, writes each new asset to ~/.openthrottle/social-media/, records it on its task and never changes a task's status.

When it has finished, reply with a short report: its exit code and its output verbatim. Exit codes: 0 = everything current or rendered (or nothing to do), 1 = a render or leak scan failed or a service was unreachable, 2 = configuration is missing. If the exit code is not 0, start the report with "ATTENTION:" and one sentence saying why.
```
