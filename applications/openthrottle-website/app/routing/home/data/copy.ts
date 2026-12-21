import { GLOBAL_FOOTER } from '~/global/data/copy';

/**
 * Copy for the Apex landing page. Components under `routing/home/` read their
 * strings from here; the shared footer's copy lives in `~/global/data/copy`.
 */

/**
 * @description How a nav link navigates: `anchor` jumps within the page,
 * `route` is a client-side route, `external` opens a new tab.
 */
export interface ApexNavLink {
  readonly href: string;
  readonly kind: 'anchor' | 'external' | 'route';
  readonly label: string;
  /** Hidden unless the blog is published (`isBlogEnabled()`). */
  readonly requiresBlog: boolean;
}

// Off until the DMG ships: the nav, the phone menu and the close band share it.
// const EARLY_ACCESS = { href: '/download', label: 'Get early access' } as const;

/** @description The disk image's name in the installer picture. */
const DMG_FILE = 'OpenThrottle-macos-arm64.dmg';

/**
 * @description Pinned to v0.1.0, whose only disk image has a versioned name.
 * Once a published release also attaches `DMG_FILE` (OpenThrottle/apex#282),
 * go back to `/releases/latest/download/${DMG_FILE}`.
 */
const DMG_HREF = `${GLOBAL_FOOTER.githubLink.href}/releases/download/v0.1.0/OpenThrottle-0.1.0-macos-arm64.dmg`;

export const APEX_NAV = {
  ariaLabel: 'Primary',
  // cta: EARLY_ACCESS,
  homeLabel: GLOBAL_FOOTER.homeLabel,
  links: [
    { href: '#install', kind: 'anchor', label: 'Install', requiresBlog: false },
    { href: '#product', kind: 'anchor', label: 'Product', requiresBlog: false },
    { href: '#faq', kind: 'anchor', label: 'Questions', requiresBlog: false },
    { href: '/blog', kind: 'route', label: 'Blog', requiresBlog: true },
    {
      href: GLOBAL_FOOTER.githubLink.href,
      kind: 'external',
      label: GLOBAL_FOOTER.githubLink.label,
      requiresBlog: false,
    },
  ] satisfies readonly ApexNavLink[],
  menu: {
    close: 'Close the menu',
    open: 'Open the menu',
    requirements: 'macOS 14 or later · Apple silicon',
    title: 'Menu',
  },
} as const;

export const APEX_HERO = {
  download: { href: DMG_HREF, label: 'or download the .dmg' },
  /**
   * The hero rotates through these, first to last. The first is the one the
   * page leads with: the h1's accessible text, the server render and the only
   * one shown when motion is reduced.
   */
  headlines: [
    {
      first: `Your agents don't need a babysitter`,
      second: 'They need a plan',
    },
    { first: 'Hand your agents a plan', second: 'Come back to commits' },
    { first: 'Bring your own agents', second: 'Keep your own bill' },
  ],
  kicker: {
    badge: 'APEX',
    brand: 'OpenThrottle',
    note: 'early access on macOS',
  },
  lede: `OpenThrottle is a Mac app that puts the agent CLIs you already pay for, like Claude Code and Codex, in a loop. Give it a plan and the loop works through its tasks one at a time in the plan's own worktree, checking and committing each before the next, so a run keeps going long after you've walked away.`,
  requirements: `macOS 14 or later · Apple silicon · iPhone companion coming soon`,
  sceneLabel: `A figure of eight circuit, the infinity sign, laid flat and seen in perspective, with a speedometer above it. A rider laps the circuit without stopping; the needle falls under braking into each tight end, then sweeps back up as the rider accelerates out of the apex.`,
  /**
   * The share card's headline. It is seen on its own, so it names the agents
   * the hero's second headline calls `them`.
   */
  shareHeadline: {
    first: 'Hand your agents a plan',
    second: 'Come back to commits',
  },
} as const;

export const APEX_DIAL = {
  loop: 'LOOP',
  unit: 'MPH',
} as const;

export type ApexDialKey = keyof typeof APEX_DIAL;
export type ApexDialValue = (typeof APEX_DIAL)[ApexDialKey];

export const APEX_INSTALL = {
  command: 'brew install --cask openthrottle/tap/openthrottle',
  copied: 'Copied',
  copy: 'Copy',
  copyLabel: 'Copy the install command',
  prompt: '$',
} as const;

export const APEX_AGENTS = {
  ariaLabel: 'Supported agent CLIs',
  commands: ['claude', 'codex', 'cursor', 'opencode', 'copilot', 'antigravity'],
  lede: `Drives the agent CLIs already on your Mac, on the subscriptions you already pay for.`,
  prompt: '$',
} as const;

export const APEX_NUMBERS = [
  {
    body: 'From clicking the icon to a thread you can read.',
    unit: 'ms',
    value: '283',
  },
  {
    body: 'One process, while an agent streams 2,000 lines a second.',
    unit: 'MB',
    value: '96',
  },
  {
    body: 'App to install. The daemon and your data come with it.',
    unit: '',
    value: '1',
  },
] as const;

export const APEX_SETUP = {
  footnote: 'One app. One daemon. One file.',
  heading: 'Drag it to Applications. That was the setup.',
  installer: {
    appLabel: 'OpenThrottle',
    ariaLabel: `Installer window: drag the OpenThrottle app onto the Applications folder`,
    file: DMG_FILE,
    folderLabel: 'Applications',
    note: 'That is the whole installer.',
    title: 'OpenThrottle Apex',
  },
  kicker: 'The whole install',
  lede: `Everything Apex puts on your Mac fits in the list beside the window, and you only ever open one of them. Removing it means dragging the app to the Bin and deleting one folder.`,
  parts: [
    {
      body: `Native on macOS, with an iPhone companion coming soon. Not a browser tab in a frame.`,
      name: 'OpenThrottle.app',
      title: 'The app',
    },
    {
      body: `A single Rust binary. It runs your agents, keeps the queue and talks to your phone.`,
      name: 'otd',
      title: 'One daemon',
    },
    {
      body: `Plans, runs, search and history in a single SQLite file. Back it up by copying it.`,
      name: 'otd.db',
      title: 'One file',
    },
  ],
} as const;

export const APEX_BYO = {
  found: {
    agents: [
      { command: 'claude', name: 'Claude Code', plan: 'Claude Max' },
      { command: 'codex', name: 'Codex', plan: 'ChatGPT plan' },
      { command: 'copilot', name: 'GitHub Copilot', plan: 'Copilot plan' },
      { command: 'opencode', name: 'OpenCode', plan: 'Your API key' },
    ],
    heading: 'Found on this Mac',
    planHeading: 'Your plan',
    status: 'signed in',
  },
  heading: 'Bring the subscription you already pay for.',
  kicker: 'Your models, your bill',
  lede: `Apex does not resell tokens or sit between you and your provider. It drives the agent CLIs you have already signed in to, so the work runs on your own plan or API key, with the models you choose.`,
  note: 'Tokens are billed by your provider, on the plan you already have.',
  /**
   * The per-thread picker, as the Mac app offers it: each agent with the
   * models and effort levels its driver lists. Cursor, GitHub Copilot and
   * OpenCode list no efforts (the model carries it), so their Effort select
   * is empty and disabled, as in the app.
   */
  picker: {
    agents: [
      {
        efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
        models: ['Opus', 'Sonnet', 'Fable'],
        name: 'Claude Code',
      },
      {
        efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
        models: ['GPT-6-Luna', 'GPT-5.6-Terra', 'GPT-5.6-Luna'],
        name: 'Codex',
      },
      {
        efforts: [],
        models: [
          'Auto',
          'Composer 2.5',
          'Claude Opus 5.5 High',
          'Claude Sonnet 5.5 High',
          'Claude Fable 5.2 High',
          'GPT-5.6 Sol High',
          'Codex 5.3',
          'Gemini 4 Hydrogen High',
          'Grok 4.7 High',
        ],
        name: 'Cursor',
      },
      {
        efforts: [],
        models: [
          'Big Pickle',
          'DeepSeek V4.1 Flash (free)',
          'MiMo V2.6 Flash (free)',
          'Nemotron 3.5 Super VL (free)',
        ],
        name: 'OpenCode',
      },
      { efforts: [], models: ['Auto'], name: 'GitHub Copilot' },
      {
        efforts: ['low', 'medium', 'high', 'xhigh'],
        models: ['Gemini 4 Hydrogen'],
        name: 'Antigravity',
      },
    ],
    defaultEffort: 'medium',
    label: 'This thread runs on',
    labels: { agent: 'Agent', effort: 'Effort', model: 'Model' },
  },
  points: [
    'No OpenThrottle account and no OpenThrottle API key',
    'Choose the agent, model and effort for each thread',
    'Sessions, tokens and spend tracked per provider',
  ],
} as const;

export const APEX_APP_WINDOW = {
  alt: `The OpenThrottle Mac app: the sidebar on the left, a finished thread in the middle with the agent's steps, cost and answer, and the thread's details on the right`,
} as const;

export const APEX_PRODUCT = {
  heading: 'Fast is the first thing you notice. The rest is why you stay.',
  rows: [
    {
      alt: `A plan in the OpenThrottle app: two of seven tasks done and the third running, with a progress bar and the tasks grouped into waves`,
      body: `Break the work into tasks and press Run. Apex takes them in order, and you watch the plan fill in instead of babysitting a terminal.`,
      heading: 'Hand over a plan, not a prompt.',
      kicker: 'Plans',
      points: [
        'Each run works in its own git worktree',
        'Tasks grouped into waves that can run side by side',
        'Every commit names the plan and task behind it',
      ],
      shot: 'plans',
    },
    {
      alt: `The Scheduled screen: five schedules, one made by an agent and waiting for approval, one running, two up next and one paused`,
      body: `Triage new issues at 8:30. Check dependencies every six hours. Have the digest written before you sit down.`,
      heading: 'Work that starts without you.',
      kicker: 'Scheduled',
      points: [
        'Daily, interval, one-off or cron',
        'Catches up if your Mac was asleep',
        'A schedule an agent creates stays off until you approve it',
      ],
      shot: 'scheduled',
    },
    {
      alt: `The Usage screen: estimated cost for 30 days, a cost per day chart and breakdowns by provider and cost type`,
      body: `Sessions, tokens and estimated spend across every provider, day by day, without opening four billing pages.`,
      heading: 'Know what the week cost.',
      kicker: 'Usage',
      points: [
        'Cost and tokens by day, up to 90 days back',
        'Split by provider and by token type',
        'Shows what caching saved you',
      ],
      shot: 'usage',
    },
  ],
} as const;

export const APEX_VIGNETTES = {
  approval: {
    actions: ['Allow once', 'Always for this repo', 'Deny'],
    body: `Risky commands pause for you. Allow one once, allow it for the repository, or say no.`,
    command: 'git push origin fix/pairing-timeout',
    heading: 'It asks before it pushes',
  },
  commits: {
    body: `Each commit names the plan and task that asked for it, so the reason outlives the chat.`,
    heading: 'Commits that remember why',
    lines: {
      planId: '3101b3b4',
      planLabel: 'Plan-Id:',
      subject: 'fix: wait for the pairing handshake',
      taskId: '01a23ac2',
      taskLabel: 'Task-Id:',
    },
  },
  phone: {
    body: `Coming soon: pair the iPhone app with a QR code, then follow a run and approve the push from wherever you are.`,
    caption: { first: 'Scan once.', second: 'No account.' },
    heading: 'Your phone comes along',
  },
} as const;

export const APEX_FAQ = {
  heading: 'Before you install.',
  kicker: 'Questions',
  questions: [
    {
      answer: `No. Apex runs the agent CLIs you have already signed in to. There is nothing to sign up for.`,
      question: 'Do I need an account?',
    },
    {
      answer: `Claude Code, Codex, Cursor, OpenCode, Copilot and Antigravity. Apex finds the ones installed on your Mac and leaves the rest out.`,
      question: 'Which agents does it run?',
    },
    {
      answer: `Not today. Apex needs Apple silicon and macOS 14 or later. The iPhone companion, coming soon, will need iOS 17.`,
      question: 'Does it run on an Intel Mac?',
    },
    {
      answer: `In one folder in your home directory, mostly a single SQLite file. Nothing leaves your Mac except what your agents send to their own providers.`,
      question: 'Where does my data live?',
    },
    {
      answer: `Drag OpenThrottle to the Bin and delete that one folder. Nothing else was installed.`,
      question: 'How do I remove it?',
    },
  ],
} as const;

export const APEX_CLOSE = {
  // cta: EARLY_ACCESS,
  download: { href: DMG_HREF, label: 'Download the .dmg' },
  heading: 'Install once',
  note: 'Apex is in early access.',
} as const;

export const APEX_META = {
  description: `OpenThrottle Apex is a native Mac app that puts Claude Code, Codex and the other agent CLIs you already pay for in a loop. Give it a plan and the loop works through its tasks one at a time, checking and committing each, so a run keeps going after you walk away.`,
  title: `OpenThrottle Apex · Your agents need a plan, not a babysitter`,
} as const;
