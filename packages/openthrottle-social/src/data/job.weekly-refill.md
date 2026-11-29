# Scheduled job: weekly @openthrottleai draft refill

Created through the OpenThrottle MCP scheduling tools, so it lands at `approvalState=pending`
and does not fire until a human approves it. The job **drafts only**: every task it creates is
`BACKLOG`, and a human approves each one (`BACKLOG` → `PENDING`) before the daily poster will
send it. Prompt and settings below are the reviewed copy: change them here first.

| Setting              | Value                                                                              |
| -------------------- | ---------------------------------------------------------------------------------- |
| name                 | `@openthrottleai weekly draft refill`                                              |
| driverId             | `claude`                                                                           |
| model                | `opus` (this is public copy: taste ≥ 8 per CLAUDE.md; `sonnet` is the floor)       |
| scheduleKind         | `cron`                                                                             |
| cronPattern          | `0 6 * * 1` (Mondays, 06:00)                                                       |
| timezone             | `America/Los_Angeles`                                                              |
| misfirePolicy        | `skip`                                                                             |
| timeoutMs            | `1800000` (30 minutes)                                                             |
| repositoryCheckoutId | the primary OpenThrottle checkout, on `main`                                       |
| allowedCommands      | `git fetch origin main`, `git fetch origin main *`, `pnpm run social:x-validate *` |

The agent needs the openthrottle-mcp server (plans and tasks) and git in the checkout, and reads the media catalog from the checkout (regenerate it with `pnpm run social:media-catalog -- --write` when the showroom flows change). It never renders: `social:media-render` is a separate job's command and is not on this allow-list. Replace
`<SOCIAL_PLAN_ID>` with the posts plan's id when creating the job.

Run-now refuses a pending job, so approve it first, then fire the **dry-run prompt** once with run-now: the same text with the line
`DRY RUN: create nothing.` added at the top. Its run history must show drafts and no
`create_tasks` call. Switching to the real prompt sends the job back for one more approval.

## Prompt

```text
You draft tweets for the @openthrottleai X account. You never post, and you never approve: every task you create is BACKLOG, and a human decides what goes out.

If the first line of this prompt says DRY RUN, do everything below except creating tasks, and print the drafts you would have created instead.

The posts live in OpenThrottle plan <SOCIAL_PLAN_ID> ("@openthrottleai posts"), one task per post. A task's requirements are a JSON array holding exactly one payload:
- single: {"kind":"single","postOn":"YYYY-MM-DD","text":"…"}
- thread: {"kind":"thread","postOn":"YYYY-MM-DD","tweets":["1/\n…","2/\n…"]}
- poll: {"kind":"poll","postOn":"YYYY-MM-DD","text":"…","options":["…","…"],"durationMinutes":1440}
Any kind may add "firstReply" (posted as a reply; put links here, never in the main post). Leave out "postedTweetIds", "metrics", "mediaAsset" and "uploadedMedia". postOn is a date in America/Los_Angeles.

A single or thread draft MAY add one "media" spec, only when a picture of the real product makes the post clearer, and only of kind "screenshot" or "clip", picked from the media catalog: read `packages/openthrottle-social/src/data/media-catalog.ts` in the checkout (it lists the flows with their beats, and the surfaces you may photograph). Never invent a flow id, a route, a demo state or a beat, and never write "manual" media or free text. Never put media on a poll. Another job renders the picture; you only choose it.
- screenshot of a route: {"kind":"screenshot","tweetIndex":0,"alt":"…","capture":{"kind":"surface","path":"/plans","demoState":"seeded"}}
- screenshot of one beat of a flow: {"kind":"screenshot","tweetIndex":0,"alt":"…","capture":{"kind":"flow","flowId":"<flow id>","beat":2}}
- clip of a beat range of a flow (both beats inclusive, 5 to 30 seconds, "maxSeconds" optional): {"kind":"clip","tweetIndex":0,"alt":"…","flowId":"<flow id>","fromBeat":0,"toBeat":2,"maxSeconds":20}
Every media spec MUST carry "alt": what is on screen, for a reader who cannot see it, at most 1000 characters. It MUST carry "tweetIndex": 0 for a single post, or the index of the tweet in a thread that the picture goes with. A beat is the zero-based "index" in the flow's catalog entry; read each beat's "action" to know what it shows, and pick a picture that matches the post's claim. A flow marked "liveRun": true still renders.

1. Gather material, and use nothing else as a source of facts:
   - `git log origin/main --since="7 days ago" --grep="^feat" --format="%h %s"` after `git fetch origin main`. Each squash subject ends with its PR number, e.g. (#988).
   - Plans completed in the last 7 days, from OpenThrottle (list plans by status COMPLETED).
   - Every task of plan <SOCIAL_PLAN_ID> (get_tasks_by_plan_id), so you know which dates are taken and what has already been said.
2. Work out the empty dates from tomorrow to 30 days ahead. A date is taken if any task, in any status except CANCELED, has that postOn. Never draft for a Sunday, for Dec 25 or Dec 26, or for Jan 1.
3. Draft one post per empty date, following the calendar's mix:
   - Monday to Thursday: one feature, demo or lesson post about something real in the material.
   - Friday: "This week in OpenThrottle:" with three to four bullets of that week's merged feat PRs, ending "All open source. What should we build next?". Its firstReply is the PR links, one per line, as https://github.com/OpenThrottle/monorepo/pull/<n>.
   - Saturday: a lighter question or a poll (2 to 4 options, each at most 25 characters).
   Voice: plain, concrete and confident; first person plural; no hype words ("revolutionary", "game-changer"), no hashtags, at most one emoji. Each tweet at most 280 characters as X counts them (a URL counts 23, an emoji 2). Do not repeat a point an existing task already makes.
4. Facts: every claim must trace to a commit, PR or plan you gathered in step 1. If you cannot trace it, cut it. Never invent numbers, users, quotes or features.
5. Validate: write the payloads as one JSON array to `.openthrottle/social-drafts.json` (gitignored) and run `pnpm run social:x-validate -- .openthrottle/social-drafts.json`. Fix and re-run until every line says ok; a line that says INVALID media names the bad value, so pick again from the catalog or drop the media. Delete the file.
6. Create all the drafts with ONE create_tasks call on plan <SOCIAL_PLAN_ID>. Each task has status "BACKLOG" (never PENDING or anything else), a short title naming the post, requirements set to [payload], and a description that starts with "Sources:" and lists the PR or plan URL behind every fact (https://github.com/OpenThrottle/monorepo/pull/<n>, or the plan id). Do not update, delete or re-order any existing task.
7. Reply with a short report: the dates you filled, one line per draft (date, kind, title), and any date you left empty and why.
```
