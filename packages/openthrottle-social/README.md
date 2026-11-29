# @openthrottle/openthrottle-social

Posts @openthrottleai's tweets from OpenThrottle itself. Each tweet is a task in the rolling
**"@openthrottleai posts"** plan. A daily scheduled job posts that day's approved tweet and
records its views a day later, and a weekly job drafts about 30 days ahead for a human to approve.
It is pay-per-use on the X API, with no third-party scheduler.

The plan is tagged `no-plan-run`, so the server refuses to run it as a plan run. Its tasks are
posts, not code.

## Commands

All of them run from the repository root and read `~/.openthrottle/.env`.

| Command                                                                 | What it does                                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm run social:x-auth`                                                | One-time OAuth setup: approve the app in the browser, store the refresh token              |
| `pnpm run social:x-post -- [--dry-run] [--plan <id>]`                   | Post today's approved tweet (America/Los_Angeles)                                          |
| `pnpm run social:x-metrics -- [--dry-run] [--plan <id>]`                | Record views on tweets posted a day or more ago                                            |
| `pnpm run social:x-validate -- <drafts.json>`                           | Check a JSON array of draft payloads against the tweet-task contract and the media catalog |
| `pnpm run social:media-catalog -- --write \| --check`                   | Regenerate, or verify, the media catalog from the showroom flow registry                   |
| `pnpm run social:media-render -- [--days 14] [--dry-run] [--plan <id>]` | Render the screenshots and clips of posts in the next 14 days that have no current asset   |

Exit codes: `0` done or nothing to do, `1` a task went `BLOCKED` or a service was unreachable,
`2` configuration missing, `3` a media post needs a human.

The env file needs these keys. The values come from the X developer portal and from
`social:x-auth`; never paste them into the repo, a task or a chat:

```bash
OPENTHROTTLE_GRAPHQL_URL=…        # already written by openthrottle-server
OPENTHROTTLE_MCP_AUTH_TOKEN=…     # already written by openthrottle-server
OPENTHROTTLE_SOCIAL_PLAN_ID=…     # the "@openthrottleai posts" plan id
X_CLIENT_ID=…                     # X developer portal → your app → Keys and tokens
X_CLIENT_SECRET=…                 # only for a confidential client
X_REFRESH_TOKEN=…                 # written by social:x-auth, rotated by every run
```

The three scheduled jobs' reviewed prompts and settings are
[src/data/job.daily-poster.md](src/data/job.daily-poster.md),
[src/data/job.weekly-refill.md](src/data/job.weekly-refill.md) and
[src/data/job.media-render.md](src/data/job.media-render.md). No code reads them: they are the
copy a human (or an agent with `OPENTHROTTLE_MCP_TOOLSETS=scheduling`) pastes into the
OpenThrottle MCP scheduling tools to create or update each job. Change the file first, then the job.

## Development

```bash
pnpm nx run @openthrottle/openthrottle-social:test
pnpm nx run @openthrottle/openthrottle-social:lint
pnpm nx run @openthrottle/openthrottle-social:typecheck
```

It is a private, source-first workspace package: a consumer adds
`"@openthrottle/openthrottle-social": "workspace:^"` and runs `pnpm install`.

## Runbook

### How a post moves

| Status        | Meaning                                       | Who sets it                |
| ------------- | --------------------------------------------- | -------------------------- |
| `BACKLOG`     | Drafted, not approved                         | the refill job, or you     |
| `PENDING`     | Approved: posts at 07:00 PT on its `postOn`   | **only you**               |
| `IN_PROGRESS` | Posting (or stopped mid-thread)               | the poster                 |
| `COMPLETED`   | Posted. The summary holds the URL and the ids | the poster, or you by hand |
| `SKIPPED`     | Killed                                        | you                        |
| `BLOCKED`     | The post failed. The summary says why         | the poster                 |

The permanent `BLOCKED` task "Refill marker: keeps this plan open" stops the plan from closing
itself when the last post completes. Leave it alone.

### Approve a week of drafts

Open the posts plan in the developer app and read each `BACKLOG` task: the text is in its
requirements, and its description lists the sources behind every fact. Set the ones you want to
`PENDING`. Fill in or skip anything with `[placeholders]` first.

### Edit or skip a post

- **Skip:** set the task `SKIPPED`.
- **Edit:** change the text in the task's requirements (keep it one JSON payload in an array),
  then check it:

  ```bash
  pnpm run social:x-validate -- /tmp/draft.json
  ```

  with `/tmp/draft.json` holding `[ <the payload> ]`. To move a post, change its `postOn`.

- **See exactly what tomorrow sends:** `pnpm run social:x-post -- --dry-run`. It changes
  nothing, not even the token.

### Media catalog

A draft's `media` spec may only name what the showroom can render, listed in
[`src/data/media-catalog.ts`](src/data/media-catalog.ts): flows (id, title, beats by zero-based
index, and whether it needs a live run) and surfaces (route paths shot in the `seeded` demo
state). `social:x-validate` rejects a draft whose flow id, beat, route or demo state is not in
it, plus free-text (`manual`) media and media on a poll, and says "pick from the media catalog".

The file is generated, never edited: showroom builds it from its registered flows (those whose
episode has nothing in `production.blockedOn`) and from the curated routes in
`packages/openthrottle-showroom/src/data/media-surfaces.ts`, dropping any route under the auth
middleware's beta-gated prefixes. After adding, unblocking or re-beating a flow, or changing that
list, run `pnpm run social:media-catalog -- --write` and commit the result. `--check` exits 1 on
drift, and the showroom `buildMediaCatalog` test fails in CI the same way.

### Media posts

A `screenshot` or `clip` media spec is uploaded and attached by the poster, on the posting day:

1. The task must carry a rendered `mediaAsset` (`~/.openthrottle/social-media/<specHash>.{png,jpg,mp4}`).
   The poster is the hard gate and checks, in order: `missing` (no `mediaAsset`), `file-missing`,
   `sha-mismatch`, `unsupported-type`, `scan-failed` (the leak scan did not pass), `stale` (the
   asset's `specHash` is not the current one: the spec, `applications/openthrottle-developer`,
   `packages/openthrottle-showroom` or its demo snapshot changed since the render). A poll with media
   is `poll-with-media`. Any failure leaves the task `PENDING`, notes the reason on the plan and
   exits `3`: render it again (or fix the post), never post it without the picture.
2. It then uploads (a still in one request, a clip in 5 MB chunks, waiting at most 120 s for X to
   process it), sets the alt text, and writes `uploadedMedia` (`mediaId`, `expiresAt`, `specHash`)
   to the task **before** sending any tweet. The id attaches to the tweet at `media.tweetIndex`.
3. A re-run reuses a recorded `mediaId` made from the same `specHash` with more than 10 minutes
   left, so a crash or a `BLOCKED` retry never uploads twice. Once the media tweet is in
   `postedTweetIds`, nothing is uploaded or read again.

`--dry-run` prints the asset (path, size, sha256, specHash, scan) and the upload plan (simple or
chunked, chunk count, reuse or new) and calls neither X nor OpenThrottle.

Upload errors block the task like a tweet error (`BLOCKED media upload: <reason>`; the table
below). The media id is already recorded, so a retry only repeats what is left.

**The X token must be re-issued.** Uploading needs the `media.write` scope, which tokens issued
before this feature lack: until you re-run `pnpm run social:x-auth` (below), uploads block with
`auth`.

### Render media

`social:media-render` makes the assets that the poster uploads. It is a showroom script,
`packages/openthrottle-showroom/src/scripts/media-render.ts`, with the root alias kept under
`social:`. It runs daily as its own scheduled job,
[src/data/job.media-render.md](src/data/job.media-render.md). Run it from a checkout that is
**not** serving your stack: it rebuilds `openthrottle-server` and `openthrottle-developer` there.

For every `BACKLOG` or `PENDING` post dated within `--days` (default 14) whose `screenshot` or
`clip` has no current asset, it does this:

1. Reseeds the demo database (fictional data, never your plans) and serves production builds on
   their own ports (`--developer-port 7180 --server-port 7181`).
2. Captures the still or clip, then runs the showroom leak scan.
3. Writes the asset to `~/.openthrottle/social-media/<specHash>.{png,jpg,mp4}` and records
   `mediaAsset` on the task.

It never changes a task's status. A post whose asset is current is skipped, so a re-run costs
nothing. `--dry-run` lists what it would render, and why, without starting anything.

| Output                           | Meaning                                                             | Fix                                                           |
| -------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------- |
| `manual …`                       | A hand-posted (`manual`) spec. Nothing to render                    | Post it by hand (below)                                       |
| `would render … new`             | No asset yet                                                        | Run it without `--dry-run`                                    |
| `would render … stale`           | The spec, the app, showroom or the demo snapshot changed            | Run it. A `PENDING` post gets a "review before it posts" note |
| `leak-scan-failed`               | The capture showed text the leak scan refuses. Nothing was recorded | Fix the demo data or the spec, then run it again              |
| `could not start the demo stack` | Postgres or Redis is down, a port is taken, or the build failed     | `pnpm run database:start`, free the port, then run it again   |

Any failure exits `1` and writes a note on the plan, scoped to the task. The post then waits for
you, and the poster refuses it until an asset passes.

**Re-render one post:** change its spec (or delete its `mediaAsset` from the requirements) and
run the command again. A changed spec gets a new `specHash`, so the old file is never reused.

**After editing a post's media**, set it back to `BACKLOG` and approve it again once you have
seen the new asset on its task page. Approving a post approves its picture.

A `manual` spec (or the legacy free-text `media`) is unchanged: the poster leaves the task `PENDING`
and exits `3`. Post it from the X app with the media attached, then set the task `COMPLETED` with
the post's URL in its summary. To get views recorded too, add the tweet ids (first tweet first) to
`postedTweetIds` in its requirements.

### When a post is BLOCKED

The summary starts with the reason:

| Reason             | Meaning                                                   | Fix                                        |
| ------------------ | --------------------------------------------------------- | ------------------------------------------ |
| `credits` (402)    | The X API pay-per-use balance is empty                    | Top up credits (below), then retry         |
| `auth` (401)       | X refused the token, or the refresh token no longer works | Re-run the OAuth setup (below), then retry |
| `rate-limit` (429) | X is throttling the app                                   | Wait, then retry                           |
| `forbidden` (403)  | X refused the post itself, often as a duplicate           | Reword it, then retry                      |
| `http`, `network`  | X errored or could not be reached                         | Retry                                      |

A media upload that X refuses, fails to process or does not finish in 120 s reports under the
same reasons (`media upload: …`, or `media alt text: …`).

**Retry** means: set the task back to `PENDING` with today's (or a later) `postOn`. Tweets
already posted are listed in the summary and kept in `postedTweetIds`, so a retry sends only the
rest of a thread and never posts the same tweet twice.

### Re-run the OAuth setup

When posts block with `auth`, or after revoking the app:

1. In the X developer portal, make sure the app's callback URL is `http://127.0.0.1:8765/callback`
   and its permissions are read and write.
2. Sign in to X as @openthrottleai in your browser.
3. Run `pnpm run social:x-auth`, open the URL it prints, and approve. The scopes are `media.write`,
   `offline.access`, `tweet.read`, `tweet.write` and `users.read`; a token from before `media.write`
   was added must be re-issued this way.

It writes a fresh `X_REFRESH_TOKEN` to `~/.openthrottle/.env` and prints no secret. Every run
afterwards rotates the token and writes the new one back. A copy of the env file from before
that run stops working, so don't restore an old one.

### Top up X credits

The X API has no free tier: it bills per call against prepaid credits. Buy them yourself in the X
developer portal under Billing. Nothing in this package can, or ever will, buy credits.

### What it costs

At the current calendar (about 25 posts a month, seven of them with a link in their first
reply) it comes to roughly **$2 a month**: about $0.015 a post, about $0.20 for any post that
contains a URL (a first reply included), and about $0.001 for each daily metrics read. The links
are most of the bill; links sit in first replies for reach, not to save money.

Media adds little. Setting alt text costs $0.005 per media post (`POST /2/media/metadata`), and X
documents no price for the upload itself. Rendering runs on this machine and calls no paid API.
