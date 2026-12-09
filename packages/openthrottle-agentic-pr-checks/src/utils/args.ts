/**
 * @description `pr-checks` CLI argument parsing: pure, so every branch is testable.
 */

/** @public */
export type ReporterKind = 'check-runs' | 'statuses';

/** @public */
export interface PrChecksCliOptions {
  /** Backtest only: load checks from this local folder instead of the base commit. */
  readonly checksDir: string | undefined;
  readonly concurrency: number | undefined;
  readonly driverId: string;
  readonly dryRun: boolean;
  readonly model: string | undefined;
  readonly owner: string;
  readonly pullNumber: number;
  readonly remote: string;
  readonly repo: string;
  readonly repoDir: string;
  readonly reporter: ReporterKind;
  readonly token: string;
}

/** @public */
export type ParsePrChecksArgsResult =
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'help' }
  | { readonly kind: 'ok'; readonly options: PrChecksCliOptions };

const REPO_PATTERN = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/;
const VALUE_FLAGS: ReadonlySet<string> = new Set([
  '--checks-dir',
  '--concurrency',
  '--driver',
  '--model',
  '--pr',
  '--remote',
  '--repo',
  '--repo-dir',
  '--report',
]);

const readFlags = (
  argv: readonly string[],
):
  | {
      readonly flags: ReadonlyMap<string, string>;
      readonly switches: ReadonlySet<string>;
    }
  | string => {
  const flags = new Map<string, string>();
  const switches = new Set<string>();
  let index = 0;

  while (index < argv.length) {
    const arg = argv[index] ?? '';

    if (!VALUE_FLAGS.has(arg)) {
      switches.add(arg);
      index += 1;
      continue;
    }

    const value = argv[index + 1];

    if (value === undefined || value.startsWith('--')) {
      return `${arg} needs a value`;
    }

    flags.set(arg, value);
    index += 2;
  }

  return { flags, switches };
};

const positiveInt = (value: string | undefined): number | undefined => {
  if (value === undefined || !/^\d+$/.test(value)) {
    return undefined;
  }

  const parsed = Number(value);

  return parsed > 0 ? parsed : undefined;
};

/**
 * @description Parses argv (without the node and script entries). The token comes only from the
 * environment (`GITHUB_TOKEN`, then `GH_TOKEN`), never from a flag, so it never lands in a process
 * listing.
 * @public
 */
export const parsePrChecksArgs = (
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  cwd: string,
): ParsePrChecksArgsResult => {
  const read = readFlags(argv[0] === '--' ? argv.slice(1) : argv);

  if (typeof read === 'string') {
    return { kind: 'error', message: read };
  }

  const { flags, switches } = read;

  if (switches.has('--help') || switches.has('-h')) {
    return { kind: 'help' };
  }

  const unknown = [...switches].filter((flag) => flag !== '--dry-run');

  if (unknown.length > 0) {
    return { kind: 'error', message: `unknown argument ${unknown.join(' ')}` };
  }

  const repoMatch = REPO_PATTERN.exec(flags.get('--repo') ?? '');
  const pullNumber = positiveInt(flags.get('--pr'));
  const report = flags.get('--report') ?? 'check-runs';
  const concurrencyFlag = flags.get('--concurrency');
  const concurrency = positiveInt(concurrencyFlag);
  const token = env.GITHUB_TOKEN ?? env.GH_TOKEN ?? '';
  const checksDir = flags.get('--checks-dir');

  if (repoMatch === null) {
    return { kind: 'error', message: `--repo must be <owner>/<name>` };
  }

  if (pullNumber === undefined) {
    return { kind: 'error', message: `--pr must be a pull request number` };
  }

  if (report !== 'check-runs' && report !== 'statuses') {
    return {
      kind: 'error',
      message: `--report must be check-runs or statuses`,
    };
  }

  if (concurrencyFlag !== undefined && concurrency === undefined) {
    return {
      kind: 'error',
      message: `--concurrency must be a positive integer`,
    };
  }

  if (checksDir !== undefined && !switches.has('--dry-run')) {
    return { kind: 'error', message: `--checks-dir needs --dry-run` };
  }

  if (token === '') {
    return { kind: 'error', message: `set GITHUB_TOKEN (or GH_TOKEN)` };
  }

  return {
    kind: 'ok',
    options: {
      checksDir,
      concurrency,
      driverId: flags.get('--driver') ?? 'claude',
      dryRun: switches.has('--dry-run'),
      model: flags.get('--model'),
      owner: repoMatch[1] ?? '',
      pullNumber,
      remote: flags.get('--remote') ?? 'origin',
      repo: repoMatch[2] ?? '',
      repoDir: flags.get('--repo-dir') ?? cwd,
      reporter: report,
      token,
    },
  };
};
