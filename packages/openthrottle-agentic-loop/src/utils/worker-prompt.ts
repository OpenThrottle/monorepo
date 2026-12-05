import { fillTemplate } from '@openthrottle/nodejs-utils';

import {
  FAILURE_TAIL_MAX_BYTES,
  FAILURE_TAIL_MAX_LINES,
} from '../data/constants.ts';
import {
  WORKER_PROMPT_HARD_RULES,
  WORKER_PROMPT_INTRO,
  WORKER_PROMPT_REPOSITORY_RULES,
  WORKER_PROMPT_RESULT_INSTRUCTIONS,
  WORKER_PROMPT_TOOLS_HEADING,
  WORKER_PROMPT_TOOLS_INTRO,
  WORKER_PROMPT_UI_AVAILABLE_SERVER,
  WORKER_PROMPT_UI_CHECK_EACH,
  WORKER_PROMPT_UI_EVIDENCE,
  WORKER_PROMPT_UI_FAILURE_ADVICE,
  WORKER_PROMPT_UI_FAILURE_EVIDENCE,
  WORKER_PROMPT_UI_FAILURE_HEADING,
  WORKER_PROMPT_UI_FAILURE_REASON,
  WORKER_PROMPT_UI_HEADING,
  WORKER_PROMPT_UI_LINES_INTRO,
  WORKER_PROMPT_UI_NO_BROWSER_REASON,
  WORKER_PROMPT_UI_NO_SERVER_REASON,
  WORKER_PROMPT_UI_NO_SIGN_IN,
  WORKER_PROMPT_UI_PLAYWRIGHT_ONLY,
  WORKER_PROMPT_UI_REPORT,
  WORKER_PROMPT_UI_SIGNED_IN,
  WORKER_PROMPT_UI_UNAVAILABLE_INSTRUCTIONS,
  WORKER_PROMPT_UI_UNAVAILABLE_REASON,
  WORKER_PROMPT_UI_WITH_CLI,
  WORKER_PROMPT_UI_WITH_PLAYWRIGHT,
} from '../data/worker-prompt.ts';
import type { AttemptFailure, LoopTask } from '../types/loop.ts';
import type { UiServerAvailability } from '../types/ui-verification.ts';
import { stripAnsi } from './command-output.ts';
import { getUiRequirements } from './ui-verification.ts';

/** @public */
export interface BuildWorkerPromptInput {
  /** Run-scoped operator guidance, oldest first. */
  readonly guidance: readonly string[];
  /** The run's resolved MCP servers (§ 14); the tools section lists exactly these. */
  readonly mcpServerNames: readonly string[];
  readonly previousFailure: AttemptFailure | undefined;
  readonly task: LoopTask;
  /** What the job resolved for this task's `ui:` lines (§ 14). */
  readonly uiVerification: UiServerAvailability;
}

/** @description The browser MCP the UI section prefers when the run has it. */
const PLAYWRIGHT_SERVER_NAME = 'playwright';

const failureSection = (failure: AttemptFailure): string => {
  if (failure.kind === 'validation') {
    const tail = tailForRetry(failure.tail);
    const count = tail.length === 0 ? 0 : tail.split('\n').length;

    return [
      `# Previous attempt failed validation`,
      `Command: ${failure.command}`,
      `Exit code: ${failure.exitCode}`,
      `Last ${count} lines of output:`,
      tail,
    ].join('\n');
  }

  if (failure.kind === 'commit') {
    return [
      `# Previous attempt failed to commit`,
      `The caller's commit step was rejected. Fix the cause (do not commit yourself). Output:`,
      tailForRetry(failure.output),
    ].join('\n');
  }

  if (failure.kind === 'ui-verification') {
    const lines = [
      WORKER_PROMPT_UI_FAILURE_HEADING,
      fillTemplate(WORKER_PROMPT_UI_FAILURE_REASON, {
        reason: failure.reason,
      }),
    ];

    if (failure.evidence.length > 0) {
      lines.push(
        WORKER_PROMPT_UI_FAILURE_EVIDENCE,
        ...failure.evidence.map((path) => `- ${path}`),
      );
    }

    lines.push(WORKER_PROMPT_UI_FAILURE_ADVICE);

    return lines.join('\n');
  }

  return [`# Previous attempt failed`, failure.message].join('\n');
};

const toolsSection = (names: readonly string[]): string | undefined => {
  if (names.length === 0) {
    return undefined;
  }

  const items = names.map((name) => `- ${name}`);

  return [
    WORKER_PROMPT_TOOLS_HEADING,
    WORKER_PROMPT_TOOLS_INTRO,
    ...items,
  ].join('\n');
};

const signInInstruction = (storageStatePath: string | undefined): string => {
  if (storageStatePath === undefined) {
    return WORKER_PROMPT_UI_NO_SIGN_IN;
  }

  return fillTemplate(WORKER_PROMPT_UI_SIGNED_IN, { storageStatePath });
};

const verifyInstruction = (
  names: readonly string[],
  verifyCommand: string | undefined,
): string | undefined => {
  const hasPlaywright = names.includes(PLAYWRIGHT_SERVER_NAME);

  if (hasPlaywright) {
    return verifyCommand === undefined
      ? `${WORKER_PROMPT_UI_WITH_PLAYWRIGHT} ${WORKER_PROMPT_UI_PLAYWRIGHT_ONLY}`
      : WORKER_PROMPT_UI_WITH_PLAYWRIGHT;
  }

  return verifyCommand === undefined
    ? undefined
    : fillTemplate(WORKER_PROMPT_UI_WITH_CLI, { verifyCommand });
};

const availableUiInstructions = (
  verification: Extract<UiServerAvailability, { kind: 'available' }>,
  names: readonly string[],
): string => {
  const { baseUrl, evidenceRelativeDir, storageStatePath, verifyCommand } =
    verification;
  const how = verifyInstruction(names, verifyCommand);
  const signIn = signInInstruction(storageStatePath);

  if (how === undefined) {
    return [
      fillTemplate(WORKER_PROMPT_UI_AVAILABLE_SERVER, { baseUrl }),
      unavailableUiInstructions(WORKER_PROMPT_UI_NO_BROWSER_REASON),
    ].join('\n\n');
  }

  return [
    fillTemplate(WORKER_PROMPT_UI_AVAILABLE_SERVER, { baseUrl }),
    signIn,
    `${WORKER_PROMPT_UI_CHECK_EACH} ${how}`,
    fillTemplate(WORKER_PROMPT_UI_EVIDENCE, {
      evidenceDir: evidenceRelativeDir,
    }),
    WORKER_PROMPT_UI_REPORT,
  ].join('\n\n');
};

const unavailableUiInstructions = (reason: string): string => {
  return [
    fillTemplate(WORKER_PROMPT_UI_UNAVAILABLE_REASON, { reason }),
    fillTemplate(WORKER_PROMPT_UI_UNAVAILABLE_INSTRUCTIONS, {
      reasonJson: JSON.stringify(reason),
    }),
  ].join('\n\n');
};

const unavailableReason = (verification: UiServerAvailability): string => {
  if (verification.kind === 'unavailable') {
    return verification.reason;
  }

  return WORKER_PROMPT_UI_NO_SERVER_REASON;
};

const wrapUiSection = (uiLines: readonly string[], body: string): string => {
  return [
    WORKER_PROMPT_UI_HEADING,
    WORKER_PROMPT_UI_LINES_INTRO,
    uiLines.map((line) => `- ${line}`).join('\n'),
    '',
    body,
  ].join('\n');
};

/** @description Present only for a task with `ui:` lines; `none` with lines is treated as unavailable. */
const uiSection = (
  uiLines: readonly string[],
  verification: UiServerAvailability,
  names: readonly string[],
): string | undefined => {
  if (uiLines.length === 0) {
    return undefined;
  }

  if (verification.kind === 'available') {
    return wrapUiSection(uiLines, availableUiInstructions(verification, names));
  }

  return wrapUiSection(
    uiLines,
    unavailableUiInstructions(unavailableReason(verification)),
  );
};

/**
 * @description The worker prompt (docs/workflows/ot-loop-job.md § 3), built from the task row,
 * operator guidance and the previous attempt's failure. Pure; no slash command, and names only the
 * MCP servers and tools resolved for the run (the pre-approved servers, and the playwright tool
 * for a `ui:` task).
 * @public
 */
export const buildWorkerPrompt = (input: BuildWorkerPromptInput): string => {
  const { guidance, mcpServerNames, previousFailure, task } = input;
  const sections: string[] = [
    WORKER_PROMPT_INTRO,
    `# Task\n${task.title}\n\n${task.description}`,
  ];

  if (task.requirements.length > 0) {
    const items = task.requirements.map((entry) => `- ${entry}`);

    sections.push(`# Acceptance criteria\n${items.join('\n')}`);
  }

  if (guidance.length > 0) {
    sections.push(`# Operator guidance\n${guidance.join('\n\n')}`);
  }

  if (previousFailure !== undefined) {
    sections.push(failureSection(previousFailure));
  }

  const tools = toolsSection(mcpServerNames);
  const ui = uiSection(
    getUiRequirements(task.requirements),
    input.uiVerification,
    mcpServerNames,
  );

  for (const section of [tools, ui]) {
    if (section !== undefined) {
      sections.push(section);
    }
  }

  sections.push(
    WORKER_PROMPT_REPOSITORY_RULES,
    WORKER_PROMPT_HARD_RULES,
    WORKER_PROMPT_RESULT_INSTRUCTIONS,
  );

  return `${sections.join('\n\n')}\n`;
};

/**
 * @description Defensive read of a task row's `requirementsJson`: a string holding a JSON array of
 * strings yields its non-blank entries; anything else yields no criteria.
 * @public
 */
export const parseRequirements = (value: unknown): readonly string[] => {
  if (typeof value !== 'string') {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(value);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (entry): entry is string =>
        typeof entry === 'string' && entry.trim().length > 0,
    );
  } catch {
    return [];
  }
};

const REPLACEMENT_CHAR = String.fromCharCode(0xfffd);

/**
 * @description Failure tail for a retry prompt (§ 6): ANSI stripped, last 200 lines, capped at 16 KB.
 * @public
 */
export const tailForRetry = (output: string): string => {
  const clean = stripAnsi(output);
  const lines = clean.split('\n').slice(-FAILURE_TAIL_MAX_LINES);
  const joined = lines.join('\n');
  const bytes = Buffer.from(joined, 'utf8');

  if (bytes.length <= FAILURE_TAIL_MAX_BYTES) {
    return joined;
  }

  const kept = bytes
    .subarray(bytes.length - FAILURE_TAIL_MAX_BYTES)
    .toString('utf8');

  return kept.startsWith(REPLACEMENT_CHAR) ? kept.slice(1) : kept;
};
