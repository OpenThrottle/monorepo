import type { ApexProfile } from '../types/apex';

/**
 * @description Apex copy for the org profile only. It restates the approved
 * site copy in
 * `applications/openthrottle-website/app/routing/home/data/copy.ts`
 * (`APEX_HERO`, `APEX_INSTALL`, `APEX_SETUP`, `APEX_BYO`, `APEX_PRODUCT`,
 * `APEX_VIGNETTES`), because a package may not import from an application.
 * Change a claim there first, then here. Links come from `getApexLinks`.
 * @public
 */
export const APEX_PROFILE = {
  agents: [
    'Claude Code',
    'Codex',
    'Cursor',
    'OpenCode',
    'Copilot',
    'Antigravity',
  ],
  features: [
    {
      body: `Break the work into tasks and press Run. Apex takes them in order, and you watch the plan fill in instead of babysitting a terminal.`,
      title: 'Plans, not prompts',
    },
    {
      body: `Each run works in its own git worktree, and each task is checked and committed before the next.`,
      title: 'A worktree per run',
    },
    {
      body: `Apex drives the agent CLIs you have already signed in to, so the work runs on your own plan or API key, with the models you choose.`,
      title: 'Your agents, your bill',
    },
    {
      body: `Daily, interval, one-off or cron, catching up if your Mac was asleep. A schedule an agent creates stays off until you approve it.`,
      title: 'Scheduled runs',
    },
    {
      body: `Sessions, tokens and estimated spend across every provider, day by day.`,
      title: 'Usage and cost',
    },
    {
      body: `Risky commands pause for you. Allow one once, allow it for the repository, or say no.`,
      title: 'Approvals before risky commands',
    },
    {
      body: `Each commit names the plan and task that asked for it, so the reason outlives the chat.`,
      title: 'Commits that remember why',
    },
    {
      body: `A native Mac app, a single Rust daemon, and your plans, runs, search and history in one SQLite file.`,
      title: 'One app, one daemon, one file',
    },
  ],
  installCommand: 'brew install --cask openthrottle/tap/openthrottle',
  lede: `OpenThrottle is a Mac app that puts the agent CLIs you already pay for, like Claude Code and Codex, in a loop. Give it a plan and the loop works through its tasks one at a time in the plan's own worktree, checking and committing each before the next, so a run keeps going long after you've walked away.`,
  license: 'Apache 2.0',
  name: 'OpenThrottle Apex',
  requirements: 'macOS 14 or later · Apple silicon',
  stage: 'Early access',
  tagline: `Your agents don't need a babysitter. They need a plan.`,
  upcoming: [
    {
      body: `Coming soon: pair the iPhone app with a QR code, then follow a run and approve the push from wherever you are.`,
      title: 'iPhone companion',
    },
  ],
} as const satisfies ApexProfile;

/**
 * @description Registry entries Apex already ships, so the profile's "In the
 * garage" list for the platform leaves them out.
 * @public
 */
export const APEX_SHIPPED_FEATURE_IDS: readonly string[] = [
  'desktop-releases',
  'standalone-install',
];

/**
 * @description The Homebrew tap repository, listed in the org profile's
 * repositories table.
 * @public
 */
export const HOMEBREW_TAP_URL = 'https://github.com/OpenThrottle/homebrew-tap';
