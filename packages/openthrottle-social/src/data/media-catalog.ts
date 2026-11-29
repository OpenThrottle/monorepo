/**
 * @description GENERATED — DO NOT EDIT. Regenerate with `pnpm run social:media-catalog`
 * (packages/openthrottle-showroom/src/scripts/media-catalog.ts).
 *
 * What a drafted `media` spec may name: the showroom flows that render today and the routes that
 * can be shot as a still. `validateDrafts` rejects anything outside it.
 */
import type { MediaCatalog } from '../types/media-catalog.ts';

/** @public */
export const MEDIA_CATALOG: MediaCatalog = {
  flows: [
    {
      beats: [
        {
          action: `Open \`/plans/<seeded-plan-id>\` already loaded — plan detail, tasks visible, one IN_PROGRESS.`,
          index: 0,
          name: 'hook',
        },
        {
          action: `Hover the task list; the IN_PROGRESS task highlights.`,
          index: 1,
          name: 'tasks',
        },
        {
          action: `Click the IN_PROGRESS task → task detail.`,
          index: 2,
          name: 'task-detail',
        },
        {
          action: `Back to the plan; scroll to the live output stream, already streaming.`,
          index: 3,
          name: 'output',
        },
        {
          action: `Scroll the output to the commit line, which names the task it closed.`,
          index: 4,
          name: 'commit-line',
        },
        {
          action: `Back to Details; highlight the plan's description.`,
          index: 5,
          name: 'why-it-exists',
        },
      ],
      id: '01-what-is-openthrottle',
      liveRun: false,
      title: 'What is OpenThrottle in 60 seconds',
    },
    {
      beats: [
        {
          action: `Empty terminal prompt. Type \`./scripts/setup.sh\`.`,
          index: 0,
          name: 'hook',
        },
        {
          action: `Setup output scrolls; hold on the docker compose lines.`,
          index: 1,
          name: 'compose',
        },
        {
          action: 'Output reaches the seeded-user line.',
          index: 2,
          name: 'seeded',
        },
        {
          action: `Type \`pnpm run start\` in the same terminal.`,
          index: 3,
          name: 'start',
        },
        {
          action: `Server boot lines scroll; port six-oh-two-one appears.`,
          index: 4,
          name: 'boot',
        },
        {
          action: `Cut to the dashboard, authenticated, seeded data already visible.`,
          index: 5,
          name: 'dashboard',
        },
        { action: 'Hold on the dashboard.', index: 6, name: 'hold' },
      ],
      id: '02-one-command-boot',
      liveRun: false,
      title: `0 to 60 — boot the whole stack with one command`,
    },
    {
      beats: [
        {
          action: `Agent session. Type the request: \`plan out rate limiting for the public API, three tasks in order\`.`,
          index: 0,
          name: 'ask',
        },
        {
          action: `The agent calls \`create_plan\`; its arguments show the title, author, category and summary.`,
          index: 1,
          name: 'create-plan',
        },
        {
          action: `The call returns \`Created plan:\` and the plan id.`,
          index: 2,
          name: 'plan-id',
        },
        {
          action: `The agent calls \`create_tasks\` with that plan id and three tasks in order.`,
          index: 3,
          name: 'create-tasks',
        },
        {
          action: `The call returns \`Created 3 tasks\` with their titles, in order.`,
          index: 4,
          name: 'tasks-created',
        },
        {
          action: `Switch to the browser; open the plan at \`/plans/<id>?tab=tasks\`, same title.`,
          index: 5,
          name: 'in-the-app',
        },
        {
          action: `Highlight the first task row, then the last; the three tasks read in order.`,
          index: 6,
          name: 'in-order',
        },
      ],
      id: '03-first-plan',
      liveRun: false,
      title: 'Your first plan in 60 seconds',
    },
    {
      beats: [
        { action: 'Plan detail open, tasks visible.', index: 0, name: 'hook' },
        { action: 'Highlight the plan header.', index: 1, name: 'plan' },
        { action: 'Highlight one task row.', index: 2, name: 'task' },
        {
          action: `Navigate to \`/notes\`, open a seeded note.`,
          index: 3,
          name: 'note',
        },
        {
          action: `Navigate to \`/projects\`, open a seeded project.`,
          index: 4,
          name: 'project',
        },
        {
          action: `On that project, highlight the plans that point at it.`,
          index: 5,
          name: 'relations',
        },
        { action: 'Hold on the plan.', index: 6, name: 'hold' },
      ],
      id: '04-mental-model',
      liveRun: false,
      title: `Plans, tasks, notes, projects — the mental model`,
    },
    {
      beats: [
        {
          action: `Terminal. Run \`pnpm run setup:mcp-instructions\`; the printed block appears.`,
          index: 0,
          name: 'wiring',
        },
        {
          action: `Highlight the printed \`claude mcp add-json … --scope user\` line.`,
          index: 1,
          name: 'copy',
        },
        {
          action: `Run that line in the same terminal; it confirms the server was added.`,
          index: 2,
          name: 'register',
        },
        {
          action: `Restart the agent CLI; its banner shows \`openthrottle-mcp\` connected.`,
          index: 3,
          name: 'restart',
        },
        {
          action: `In the agent, type: \`create a plan to add request tracing, with three tasks\`.`,
          index: 4,
          name: 'ask',
        },
        {
          action: `Agent reports the created plan id and its three tasks.`,
          index: 5,
          name: 'reply',
        },
        {
          action: `Switch to the browser; refresh \`/plans\`; the new plan is at the top with 3 tasks.`,
          index: 6,
          name: 'payoff',
        },
      ],
      id: '05-connect-ot-mcp',
      liveRun: false,
      title: `Connect OpenThrottle to Claude Code in 60 seconds`,
    },
    {
      beats: [
        {
          action: `\`/search\` open with results already on screen for \`rate limiting\`.`,
          index: 0,
          name: 'hook',
        },
        {
          action: `Clear the field; type \`how did we handle retries\`.`,
          index: 1,
          name: 'query',
        },
        {
          action: `Results render — plans, tasks and docs, none of which contain that phrase.`,
          index: 2,
          name: 'results',
        },
        {
          action: `Hold on the top result; its relevance shows in the Relevance column.`,
          index: 3,
          name: 'reason',
        },
        {
          action: `Click the top result → the plan from months ago opens.`,
          index: 4,
          name: 'open',
        },
        { action: 'Hold on the plan description.', index: 5, name: 'hold' },
      ],
      id: '07-semantic-search',
      liveRun: false,
      title: `Semantic search across every plan you have ever written`,
    },
    {
      beats: [
        {
          action: `Plan detail, one task IN_PROGRESS, output streaming below it.`,
          index: 0,
          name: 'plan',
        },
        {
          action: `Highlight the task list — one in progress, the rest pending.`,
          index: 1,
          name: 'tasks',
        },
        {
          action: `Output scrolls; a validation command runs and passes.`,
          index: 2,
          name: 'validate',
        },
        {
          action: `The task flips to COMPLETED; the next task flips to IN_PROGRESS.`,
          index: 3,
          name: 'complete',
        },
        {
          action: `Scroll to the commit for the finished task.`,
          index: 4,
          name: 'commit',
        },
        {
          action: `Hold on the plan; two tasks now complete.`,
          index: 5,
          name: 'hold',
        },
      ],
      id: '11-plan-run-one-task',
      liveRun: true,
      title: 'OT Loop — run a plan one task at a time',
    },
    {
      beats: [
        {
          action: `Plan detail with the output stream actively scrolling.`,
          index: 0,
          name: 'stream',
        },
        {
          action: 'Output continues; a tool call appears.',
          index: 1,
          name: 'tool',
        },
        {
          action: `A failing command appears in the stream, then a retry.`,
          index: 2,
          name: 'failure',
        },
        {
          action: `Scroll up in the stream to earlier output.`,
          index: 3,
          name: 'scroll-up',
        },
        {
          action: `Leave for the plans list and return to the plan's Output tab; the whole stream is still there, ending on the latest line.`,
          index: 4,
          name: 'return',
        },
        { action: 'Hold on the streaming output.', index: 5, name: 'hold' },
      ],
      id: '12-watch-run-live',
      liveRun: true,
      title: 'Watch an agent run stream live',
    },
    {
      beats: [
        {
          action: `A git log in a terminal, one commit's footer visible with the plan and task ids.`,
          index: 0,
          name: 'log',
        },
        { action: 'Zoom on the footer lines.', index: 1, name: 'zoom' },
        { action: 'Copy the task id.', index: 2, name: 'copy' },
        {
          action: `Paste into the dashboard search; the task opens.`,
          index: 3,
          name: 'paste',
        },
        {
          action: `Task detail loads — description, status, parent plan.`,
          index: 4,
          name: 'task',
        },
        {
          action: `Click up to the plan; read the description.`,
          index: 5,
          name: 'plan',
        },
        { action: 'Hold on the plan description.', index: 6, name: 'hold' },
      ],
      id: '13-plan-id-traceability',
      liveRun: false,
      title: `Every commit traced back to why it exists`,
    },
    {
      beats: [
        {
          action: `\`/dashboard\` with seeded activity, charts populated.`,
          index: 0,
          name: 'home',
        },
        { action: 'Point at the activity panel.', index: 1, name: 'activity' },
        { action: 'Click **Plans**; the list loads.', index: 2, name: 'plans' },
        {
          action: 'Click **Schedule**; jobs list loads.',
          index: 3,
          name: 'schedule',
        },
        {
          action: 'Click **Search**; type half a thought.',
          index: 4,
          name: 'search',
        },
        {
          action: 'Click **Skills**; catalogue loads.',
          index: 5,
          name: 'skills',
        },
        {
          action: `Click **Settings**; show the models section.`,
          index: 6,
          name: 'settings',
        },
      ],
      id: '21-dashboard-tour',
      liveRun: false,
      title: 'The dashboard tour in 60 seconds',
    },
    {
      beats: [
        {
          action: `Browser showing the running dashboard, then cut to the terminal behind it.`,
          index: 0,
          name: 'hook',
        },
        {
          action: `Open the committed compose file; scroll the service list.`,
          index: 1,
          name: 'compose',
        },
        {
          action: `Run the compose up command with the production profile.`,
          index: 2,
          name: 'up',
        },
        {
          action: `Containers start; health checks go green.`,
          index: 3,
          name: 'health',
        },
        {
          action: `Browser loads the dashboard on the served port.`,
          index: 4,
          name: 'dashboard',
        },
        { action: 'Hold on the dashboard.', index: 5, name: 'hold' },
      ],
      id: '22-self-host-docker-compose',
      liveRun: false,
      title: 'Self-host the whole thing on one box',
    },
    {
      beats: [
        {
          action: `The finished dashboard, then hard cut to an empty terminal.`,
          index: 0,
          name: 'finished',
        },
        {
          action: `Show \`node --version\`, \`pnpm --version\`, \`docker ps\`.`,
          index: 1,
          name: 'prerequisites',
        },
        {
          action: 'Clone the repository; `cd` into it.',
          index: 2,
          name: 'clone',
        },
        {
          action: 'Run `pnpm install`; the long wait.',
          index: 3,
          name: 'install',
        },
        { action: 'Run `./scripts/setup.sh`.', index: 4, name: 'setup' },
        {
          action: `Docker containers start: Postgres and Redis.`,
          index: 5,
          name: 'containers',
        },
        {
          action: `Migrations apply; the ledger output scrolls.`,
          index: 6,
          name: 'migrations',
        },
        {
          action: 'The seeded-user line appears.',
          index: 7,
          name: 'seeded-user',
        },
        { action: 'Run `pnpm run start`.', index: 8, name: 'start' },
        {
          action: `API boot output; then the dashboard build and serve.`,
          index: 9,
          name: 'boot',
        },
        {
          action: `Browser to the dashboard; type the demo credentials into the sign-in form; submit.`,
          index: 10,
          name: 'sign-in',
        },
        {
          action: `Dashboard loads: the demo workspace, not an empty install.`,
          index: 11,
          name: 'dashboard',
        },
        {
          action: `Terminal: \`pnpm run setup:mcp-instructions\`; copy the block.`,
          index: 12,
          name: 'mcp-block',
        },
        {
          action: `Run the printed command to register the server in the agent's config; restart the agent.`,
          index: 13,
          name: 'register',
        },
        {
          action: `Ask the agent to create a plan; it reports the plan it wrote, and the plan is at the top of Plans.`,
          index: 14,
          name: 'ask-agent',
        },
        {
          action: `Show a failed Postgres connection and the fix.`,
          index: 15,
          name: 'postgres-down',
        },
        {
          action: 'Show a stale env var and the fix.',
          index: 16,
          name: 'stale-env',
        },
        {
          action: 'Back to the working dashboard.',
          index: 17,
          name: 'working-dashboard',
        },
      ],
      id: 'L2-setup-from-scratch',
      liveRun: false,
      title: `OpenThrottle setup from scratch: clone to running in one sitting`,
    },
  ],
  surfaces: [
    { demoStates: ['seeded'], path: '/dashboard' },
    { demoStates: ['seeded'], path: '/plans' },
    { demoStates: ['seeded'], path: '/queues' },
    { demoStates: ['seeded'], path: '/rules' },
    { demoStates: ['seeded'], path: '/schedule' },
    { demoStates: ['seeded'], path: '/skills' },
    { demoStates: ['seeded'], path: '/usage' },
  ],
};
