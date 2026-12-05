import { readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

import { fillTemplate, isRecord } from '@openthrottle/nodejs-utils';
import type { UiVerifyReport } from '@openthrottle/openthrottle-agentic-ui-verify';
import {
  parseUiVerifyReport,
  UI_VERIFY_REPORT_FILE_NAME,
} from '@openthrottle/openthrottle-agentic-ui-verify';

import { OT_LOOP_CONFIG_PATH } from '../data/constants.ts';
import {
  UI_LINE_PREFIX,
  UI_NARRATION_FAILED,
  UI_NARRATION_PASSED,
  UI_NARRATION_REPORT_SUFFIX,
  UI_NARRATION_UNAVAILABLE,
  UI_SUMMARY_NOT_VERIFIED,
  UI_SUMMARY_VERIFIED,
  UI_VERIFICATION_NO_REPORT_REASON,
} from '../data/ui-verification.ts';
import type { LoopTask, WorkerVerification } from '../types/loop.ts';
import type {
  TaskUiVerification,
  UiPortConfig,
  UiPortSource,
  UiVerificationAuth,
  UiVerificationConfigRead,
} from '../types/ui-verification.ts';
import { firstLine } from './describeAttemptFailure.ts';

/**
 * @description A task's `ui:` acceptance lines (docs/workflows/ot-loop-job.md § 14), the only thing
 * that opts a task into browser verification. Entries are trimmed and returned verbatim, prefix
 * kept, so the prompt can list them exactly as written; the prefix match ignores case.
 * @public
 */
export const getUiRequirements = (
  requirements: readonly string[],
): readonly string[] => {
  return requirements
    .map((entry) => entry.trim())
    .filter((entry) => entry.toLowerCase().startsWith(UI_LINE_PREFIX));
};

/** @description What {@link describeUiVerification} needs to word one task's plan-output line. */
export interface DescribeUiVerificationInput {
  /** 1-based worker attempt that was judged. */
  readonly attempt: number;
  readonly outcome: TaskUiVerification;
  /** The task's parsed `report.json`; `undefined` when the evidence dir held none. */
  readonly report: UiVerifyReport | undefined;
  /** How many `ui:` lines the task has. */
  readonly uiLineCount: number;
}

const wordOutcome = (input: DescribeUiVerificationInput): string => {
  const { attempt, outcome, uiLineCount } = input;
  const reason = firstLine(outcome.reason);

  switch (outcome.status) {
    case 'passed':
      return fillTemplate(UI_NARRATION_PASSED, { count: String(uiLineCount) });
    case 'failed':
      return fillTemplate(UI_NARRATION_FAILED, {
        attempt: String(attempt),
        reason,
      });
    case 'unavailable':
      return fillTemplate(UI_NARRATION_UNAVAILABLE, { reason });
  }
};

/**
 * @description The plan-output line narrated when a task's verification is judged (§ 14):
 * `ui verify: passed — <n> ui line(s)`, `ui verify: failed (attempt <k>) — <reason first line>` or
 * `ui verify: unavailable — <reason>`, plus `, <passed>/<total> paths, <errors> console errors` when
 * the evidence directory had a readable `report.json`.
 */
export const describeUiVerification = (
  input: DescribeUiVerificationInput,
): string => {
  const { report } = input;
  const line = wordOutcome(input);

  if (report === undefined) {
    return line;
  }

  const suffix = fillTemplate(UI_NARRATION_REPORT_SUFFIX, {
    errors: String(
      report.paths.reduce((sum, entry) => sum + entry.consoleErrors.length, 0),
    ),
    passed: String(report.paths.filter((entry) => entry.passed).length),
    total: String(report.paths.length),
  });

  return `${line}${suffix}`;
};

/**
 * @description What the job concludes from a done result's `verification` for one task (§ 14).
 * `failed` fails the attempt; `recorded` completes the task and ends its summary with `summaryLine`;
 * `not_applicable` is a task without `ui:` lines, which ignores any `verification` field.
 */
export type UiVerificationJudgement =
  | { readonly kind: 'failed'; readonly outcome: TaskUiVerification }
  | { readonly kind: 'not_applicable' }
  | {
      readonly kind: 'recorded';
      readonly outcome: TaskUiVerification;
      readonly summaryLine: string;
    };

/**
 * @description Judges a done result's optional `verification` against the task's `ui:` lines: passed
 * records a `Browser-verified: <n> ui line(s)` line, unavailable (or no report at all) records
 * `Not browser-verified: <reason>` and still completes, failed fails the attempt.
 */
export const judgeUiVerification = (
  task: Pick<LoopTask, 'requirements'>,
  verification: WorkerVerification | undefined,
): UiVerificationJudgement => {
  const count = getUiRequirements(task.requirements).length;

  if (count === 0) {
    return { kind: 'not_applicable' };
  }

  if (verification?.status === 'failed') {
    const { evidence, reason } = verification;

    return { kind: 'failed', outcome: { evidence, reason, status: 'failed' } };
  }

  if (verification?.status === 'passed') {
    const { evidence, reason } = verification;

    return {
      kind: 'recorded',
      outcome: { evidence, reason, status: 'passed' },
      summaryLine: fillTemplate(UI_SUMMARY_VERIFIED, {
        count: String(count),
      }),
    };
  }

  const reason = verification?.reason ?? UI_VERIFICATION_NO_REPORT_REASON;

  return {
    kind: 'recorded',
    outcome: {
      evidence: verification?.evidence ?? [],
      reason,
      status: 'unavailable',
    },
    summaryLine: fillTemplate(UI_SUMMARY_NOT_VERIFIED, { reason }),
  };
};

/**
 * @description Reads `<evidenceDir>/report.json`; `undefined` when absent (a worker that checked
 * with the browser MCP writes only screenshots) or malformed.
 * @public
 */
export const readUiEvidenceReport = async (
  evidenceDir: string,
): Promise<UiVerifyReport | undefined> => {
  try {
    const text = await readFile(
      join(evidenceDir, UI_VERIFY_REPORT_FILE_NAME),
      'utf8',
    );

    return parseUiVerifyReport(text);
  } catch {
    return undefined;
  }
};

type CommandsRead =
  | { readonly commands: readonly string[]; readonly kind: 'ok' }
  | { readonly kind: 'invalid'; readonly message: string };

type AuthRead =
  | { readonly auth: UiVerificationAuth; readonly kind: 'ok' }
  | { readonly kind: 'invalid'; readonly message: string };

const invalid = (detail: string): { kind: 'invalid'; message: string } => {
  return {
    kind: 'invalid',
    message: `${OT_LOOP_CONFIG_PATH} is invalid: "uiVerification" ${detail}`,
  };
};

const isNonBlank = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim() !== '';
};

const readCommands = (value: unknown, name: string): CommandsRead => {
  if (!Array.isArray(value) || !value.every(isNonBlank)) {
    return invalid(`"${name}" must be an array of non-empty strings`);
  }

  return { commands: value, kind: 'ok' };
};

const readAuth = (value: unknown): AuthRead => {
  if (!isRecord(value)) {
    return invalid(`"auth" must be an object with a "kind"`);
  }

  if (value['kind'] === 'none') {
    return { auth: { kind: 'none' }, kind: 'ok' };
  }

  if (value['kind'] !== 'form') {
    return invalid(`"auth.kind" must be "none" or "form"`);
  }

  const { path } = value;

  if (!isNonBlank(path) || !path.startsWith('/')) {
    return invalid(`"auth.path" must be a path starting with "/"`);
  }

  return { auth: { kind: 'form', path }, kind: 'ok' };
};

type OptionalRead =
  | { readonly kind: 'invalid'; readonly message: string }
  | { readonly kind: 'ok'; readonly value: string | undefined };

const readOptionalString = (value: unknown, name: string): OptionalRead => {
  if (value === undefined) {
    return { kind: 'ok', value: undefined };
  }

  if (!isNonBlank(value)) {
    return invalid(`"${name}" must be a non-empty string when present`);
  }

  return { kind: 'ok', value };
};

const ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

type UiPortSourceRead =
  | { readonly kind: 'invalid'; readonly message: string }
  | { readonly kind: 'ok'; readonly source: UiPortSource };

/**
 * @description True for a path that is relative and stays inside its root: not absolute, no `..`
 * segment. Also guarded again at resolve time.
 */
const isInsideRoot = (path: string): boolean => {
  return !isAbsolute(path) && !path.split(/[\\/]/).includes('..');
};

const readUiPortSource = (value: unknown, index: number): UiPortSourceRead => {
  const name = `uiPort.sources[${index}]`;

  if (!isRecord(value)) {
    return invalid(`"${name}" must be an object with "file" and "key"`);
  }

  const { file, key } = value;

  if (!isNonBlank(file) || !isInsideRoot(file)) {
    return invalid(
      `"${name}.file" must be a non-empty path relative to the worktree root, without ".."`,
    );
  }

  if (!isNonBlank(key) || !ENV_KEY.test(key)) {
    return invalid(`"${name}.key" must be an env-style identifier`);
  }

  return { kind: 'ok', source: { file, key } };
};

type UiPortRead =
  | { readonly kind: 'invalid'; readonly message: string }
  | { readonly kind: 'ok'; readonly uiPort: UiPortConfig | undefined };

const readUiPort = (value: unknown): UiPortRead => {
  if (value === undefined) {
    return { kind: 'ok', uiPort: undefined };
  }

  if (!isRecord(value)) {
    return invalid(`"uiPort" must be an object with "sources"`);
  }

  const raw = value['sources'];

  if (!Array.isArray(raw) || raw.length === 0) {
    return invalid(`"uiPort.sources" must be a non-empty array`);
  }

  const sources: UiPortSource[] = [];

  for (const [index, entry] of raw.entries()) {
    const read = readUiPortSource(entry, index);

    if (read.kind === 'invalid') {
      return read;
    }

    sources.push(read.source);
  }

  return { kind: 'ok', uiPort: { sources } };
};

/**
 * @description Parses the optional `uiVerification` block of `.openthrottle/ot-loop.json`
 * (docs/workflows/ot-loop-job.md § 14). Absent yields `absent` (the feature is off); a block that
 * is present but malformed yields `invalid` naming the problem. Never throws.
 * @public
 */
export const parseUiVerificationConfig = (
  block: unknown,
): UiVerificationConfigRead => {
  if (block === undefined) {
    return { kind: 'absent' };
  }

  if (!isRecord(block)) {
    return invalid('must be an object');
  }

  const { baseUrl, readyPath } = block;
  const serve = block['serve'];

  if (!isNonBlank(baseUrl)) {
    return invalid(`"baseUrl" must be a non-empty string`);
  }

  if (!isNonBlank(readyPath) || !readyPath.startsWith('/')) {
    return invalid(`"readyPath" must be a path starting with "/"`);
  }

  if (!isRecord(serve)) {
    return invalid(`"serve" must be an object with "start" and "stop"`);
  }

  const start = readCommands(serve['start'], 'serve.start');

  if (start.kind === 'invalid') {
    return start;
  }

  if (start.commands.length === 0) {
    return invalid(`"serve.start" must name at least one command`);
  }

  const stop = readCommands(serve['stop'], 'serve.stop');

  if (stop.kind === 'invalid') {
    return stop;
  }

  const auth = readAuth(block['auth']);

  if (auth.kind === 'invalid') {
    return auth;
  }

  const isolate = readOptionalString(serve['isolate'], 'serve.isolate');

  if (isolate.kind === 'invalid') {
    return isolate;
  }

  const migrationsGlob = readOptionalString(
    block['migrationsGlob'],
    'migrationsGlob',
  );

  if (migrationsGlob.kind === 'invalid') {
    return migrationsGlob;
  }

  const uiPort = readUiPort(block['uiPort']);

  if (uiPort.kind === 'invalid') {
    return uiPort;
  }

  const verifyCommand = readOptionalString(
    block['verifyCommand'],
    'verifyCommand',
  );

  if (verifyCommand.kind === 'invalid') {
    return verifyCommand;
  }

  return {
    config: {
      auth: auth.auth,
      baseUrl,
      migrationsGlob: migrationsGlob.value,
      readyPath,
      serve: {
        isolate: isolate.value,
        start: start.commands,
        stop: stop.commands,
      },
      uiPort: uiPort.uiPort,
      verifyCommand: verifyCommand.value,
    },
    kind: 'ok',
  };
};
