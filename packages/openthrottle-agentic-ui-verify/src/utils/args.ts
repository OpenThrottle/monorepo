import { parseArgs } from 'node:util';

import { toErrorMessage } from '@openthrottle/nodejs-utils';

import {
  UI_VERIFY_ENV_KEYS,
  UI_VERIFY_EVIDENCE_PREFIX,
} from '../data/contract.ts';

/**
 * @description Which viewport the browser context emulates.
 * @public
 */
export type UiVerifyViewport = 'desktop' | 'mobile';

/**
 * @description The colour scheme a run forces, when it forces one.
 * @public
 */
export type UiVerifyColorScheme = 'dark' | 'light';

/**
 * @description One check applied to every path. `role` values keep the raw
 * `role[:name]` text; split it with {@link splitRoleExpectation}.
 * @public
 */
export interface UiVerifyExpectation {
  readonly kind: 'role' | 'testid' | 'text';
  readonly value: string;
}

/**
 * @description Validated inputs for one run.
 * @public
 */
export interface UiVerifyOptions {
  /** Accept a path that lands on a different pathname (a redirect) instead of failing it. */
  readonly allowRedirect: boolean;
  readonly baseUrl: string;
  readonly colorScheme: UiVerifyColorScheme | undefined;
  readonly expectations: readonly UiVerifyExpectation[];
  readonly outDir: string;
  readonly paths: readonly string[];
  readonly storageState: string | undefined;
  readonly timeoutMs: number;
  readonly viewport: UiVerifyViewport;
}

/**
 * @description What argument parsing decided: run, print help, or a usage error.
 * @public
 */
export type UiVerifyArgsResult =
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'help' }
  | { readonly kind: 'ok'; readonly options: UiVerifyOptions };

/**
 * @description Where evidence lands when neither `--out` nor the env names a directory.
 * @public
 */
export const DEFAULT_EVIDENCE_DIR = `${UI_VERIFY_EVIDENCE_PREFIX}manual/`;

const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * @description Split a `role[:name]` expectation into the ARIA role and the optional
 * accessible name. Only the first colon splits, so a name may contain colons.
 * @public
 */
export const splitRoleExpectation = (
  value: string,
): { readonly name: string | undefined; readonly role: string } => {
  const index = value.indexOf(':');

  if (index === -1) {
    return { name: undefined, role: value.trim() };
  }

  return {
    name: value.slice(index + 1),
    role: value.slice(0, index).trim(),
  };
};

/**
 * @description Parse the CLI arguments and env into validated options. Pure: it reads
 * nothing from the process and never throws.
 * @public
 */
export const parseUiVerifyArgs = (
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): UiVerifyArgsResult => {
  try {
    return parseValidated(argv, env);
  } catch (error) {
    return { kind: 'error', message: toErrorMessage(error) };
  }
};

const toExpectations = (
  kind: UiVerifyExpectation['kind'],
  values: readonly string[] | undefined,
): UiVerifyExpectation[] => {
  return (values ?? []).map((value) => {
    return { kind, value };
  });
};

const parseValidated = (
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): UiVerifyArgsResult => {
  const { values } = parseArgs({
    allowPositionals: false,
    args: [...argv],
    options: {
      'allow-redirect': { type: 'boolean' },
      'base-url': { type: 'string' },
      'color-scheme': { type: 'string' },
      'expect-role': { multiple: true, type: 'string' },
      'expect-testid': { multiple: true, type: 'string' },
      'expect-text': { multiple: true, type: 'string' },
      help: { type: 'boolean' },
      out: { type: 'string' },
      path: { multiple: true, type: 'string' },
      'storage-state': { type: 'string' },
      timeout: { type: 'string' },
      viewport: { type: 'string' },
    },
    strict: true,
  });

  if (values.help === true) {
    return { kind: 'help' };
  }

  const rawBaseUrl = values['base-url'] ?? env[UI_VERIFY_ENV_KEYS.BASE_URL];

  if (rawBaseUrl === undefined || rawBaseUrl.length === 0) {
    return {
      kind: 'error',
      message: `--base-url is required (or set ${UI_VERIFY_ENV_KEYS.BASE_URL})`,
    };
  }

  if (!URL.canParse(rawBaseUrl)) {
    return {
      kind: 'error',
      message: `--base-url is not a valid URL: ${rawBaseUrl}`,
    };
  }

  const paths = values.path ?? [];

  if (paths.length === 0) {
    return { kind: 'error', message: `at least one --path is required` };
  }

  const viewport = values.viewport ?? 'desktop';

  if (viewport !== 'desktop' && viewport !== 'mobile') {
    return {
      kind: 'error',
      message: `--viewport must be desktop or mobile, got: ${viewport}`,
    };
  }

  const scheme = values['color-scheme'];

  if (scheme !== undefined && scheme !== 'light' && scheme !== 'dark') {
    return {
      kind: 'error',
      message: `--color-scheme must be light or dark, got: ${scheme}`,
    };
  }

  const timeoutMs =
    values.timeout === undefined ? DEFAULT_TIMEOUT_MS : Number(values.timeout);

  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
    return {
      kind: 'error',
      message: `--timeout must be a positive integer of milliseconds, got: ${values.timeout}`,
    };
  }

  const expectations: UiVerifyExpectation[] = [
    ...toExpectations('testid', values['expect-testid']),
    ...toExpectations('role', values['expect-role']),
    ...toExpectations('text', values['expect-text']),
  ];

  const badRole = expectations.find(
    (expectation) =>
      expectation.kind === 'role' &&
      splitRoleExpectation(expectation.value).role.length === 0,
  );

  if (badRole !== undefined) {
    return {
      kind: 'error',
      message: `--expect-role needs a role before the colon: ${badRole.value}`,
    };
  }

  const rawStorageState =
    values['storage-state'] ?? env[UI_VERIFY_ENV_KEYS.STORAGE_STATE];
  const hasStorageState =
    rawStorageState !== undefined && rawStorageState.length > 0;
  const rawOutDir =
    values.out ?? env[UI_VERIFY_ENV_KEYS.EVIDENCE_DIR] ?? DEFAULT_EVIDENCE_DIR;

  return {
    kind: 'ok',
    options: {
      allowRedirect: values['allow-redirect'] === true,
      baseUrl: rawBaseUrl,
      colorScheme: scheme,
      expectations,
      outDir: rawOutDir.length === 0 ? DEFAULT_EVIDENCE_DIR : rawOutDir,
      paths,
      storageState: hasStorageState ? rawStorageState : undefined,
      timeoutMs,
      viewport,
    },
  };
};
