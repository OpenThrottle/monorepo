/**
 * Strip machine- and account-specific values from a recorded transcript so it
 * can be committed, and normalize a live argv the same way so replay can
 * compare it against the recording.
 *
 * Kept dependency-free (node built-ins only): the replay bin imports it
 * directly under Node's type stripping, with no bundler or workspace resolution.
 */

import { userInfo } from 'node:os';

import type { Transcript } from '../types/transcript.ts';

/**
 * @description One absolute path to replace with a stable token, e.g. the spawn cwd → `<CWD>`.
 *
 * @public
 */
export interface SanitizerPath {
  readonly path: string;
  readonly token: string;
}

/** @public */
export interface SanitizerOptions {
  /**
   * The recording host's OS user name, replaced whole-word with
   * {@link HOST_USER_TOKEN} (a tool's `ls -la` output carries it as the file
   * owner). Set it only when recording: replay normalization must not depend
   * on the host it runs on.
   */
  readonly hostUser: string | undefined;
  /**
   * Absolute paths to tokenize. Longer paths are replaced first, so a cwd under
   * the home directory becomes `<CWD>` rather than `<HOME>/…`.
   */
  readonly paths: readonly SanitizerPath[];
  /**
   * JSON keys whose values are account configuration, replaced wholesale with
   * {@link REDACTED} wherever they appear in a JSON stdout line.
   */
  readonly redactKeys: readonly string[];
}

/** @public */
export interface Sanitizer {
  /** Sanitize a free-text value (an argv element, a stderr chunk). */
  readonly sanitizeText: (text: string) => string;
  /** Sanitize every string in a CLI transcript, header included. */
  readonly sanitizeTranscript: (transcript: Transcript) => Transcript;
  /**
   * Sanitize a decoded JSON value: every string through {@link sanitizeText},
   * and the configured redact keys replaced wholesale at any depth.
   */
  readonly sanitizeValue: (value: unknown) => unknown;
}

/**
 * @description Replacement for a redacted secret or config value.
 *
 * @public
 */
export const REDACTED = `<REDACTED>`;

/**
 * @description Replacement for any email address.
 *
 * @public
 */
export const REDACTED_EMAIL = `user@example.com`;

/**
 * @description JSON keys that carry account configuration in the CLIs recorded so far.
 *
 * @public
 */
export const DEFAULT_REDACT_KEYS: readonly string[] = [
  'account',
  'apiKeySource',
  'email',
  'organization',
  'organizationName',
  'plugins',
];

/** @description The token a recording host's OS user name becomes. */
export const HOST_USER_TOKEN = '<USER>';

/**
 * @description Replace the whole-word OS user name in `text` (a tool's `ls -la` output
 * carries it as the file owner). A name shorter than three characters is left
 * alone: it would match ordinary words.
 *
 * @public
 */
export function redactHostUser(
  text: string,
  username: string = userInfo().username,
): string {
  if (username.length < 3) {
    return text;
  }
  return text.replace(wholeWordPattern(username), HOST_USER_TOKEN);
}

/** @description A global regex matching `word` only as a whole word. */
function wholeWordPattern(word: string): RegExp {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'g');
}

/**
 * @description An email address. The lookbehind lets a match start only at the
 * first character of a local-part run: without it a long run of local-part
 * characters with no `@` is rescanned from every index (quadratic; CodeQL
 * js/polynomial-redos). It matches exactly what the pattern without it did,
 * because the local part cannot contain `@`, so any match starting mid-run
 * shares its `@` and domain with the match starting at the run's first
 * character.
 */
const EMAIL_PATTERN =
  /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/**
 * @description Secrets that must never reach a fixture: Anthropic/OpenAI keys, GitHub
 * tokens, bearer headers and JWTs.
 */
const TOKEN_PATTERNS: readonly RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]{8,}/g,
  /sk-[A-Za-z0-9_-]{20,}/g,
  /gh[pousr]_[A-Za-z0-9]{20,}/g,
  /Bearer\s+[A-Za-z0-9._~+/-]+=*/g,
  /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
];

const UUID_PATTERN =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

const PLACEHOLDER_UUID_PREFIX = `00000000-0000-4000-8000-`;

/**
 * @description The nth (1-based) deterministic placeholder UUID. Recorded session ids map
 * onto these in order of first appearance, so a replay test passes
 * `placeholderUuid(1)` as its session id.
 *
 * @public
 */
export function placeholderUuid(index: number): string {
  return `${PLACEHOLDER_UUID_PREFIX}${index.toString(16).padStart(12, '0')}`;
}

function isPlaceholderUuid(value: string): boolean {
  return value.toLowerCase().startsWith(PLACEHOLDER_UUID_PREFIX);
}

/**
 * @description Create a sanitizer. One instance should cover one transcript: its UUID map is
 * stateful, so a session id in argv and the same id in stdout get the same
 * placeholder.
 *
 * @public
 */
export function createSanitizer(options: SanitizerOptions): Sanitizer {
  // Spread then sort (not `toSorted`): consumers such as openthrottle-server
  // compile this source against an older `lib`.
  const paths = [...options.paths]
    .filter((entry) => entry.path.length > 1)
    .sort((left, right) => right.path.length - left.path.length);
  const redactKeys = new Set(options.redactKeys);
  const uuids = new Map<string, string>();

  const remapUuid = (match: string): string => {
    if (isPlaceholderUuid(match)) {
      return match;
    }
    const key = match.toLowerCase();
    const existing = uuids.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const placeholder = placeholderUuid(uuids.size + 1);
    uuids.set(key, placeholder);
    return placeholder;
  };

  const sanitizeText = (text: string): string => {
    let result = text;
    for (const entry of paths) {
      result = result.split(entry.path).join(entry.token);
    }
    for (const pattern of TOKEN_PATTERNS) {
      result = result.replace(pattern, REDACTED);
    }
    result = result
      .replace(EMAIL_PATTERN, REDACTED_EMAIL)
      .replace(UUID_PATTERN, remapUuid);
    return options.hostUser === undefined
      ? result
      : redactHostUser(result, options.hostUser);
  };

  const sanitizeValue = (value: unknown): unknown => {
    if (typeof value === 'string') {
      return sanitizeText(value);
    }
    if (Array.isArray(value)) {
      return value.map(sanitizeValue);
    }
    if (typeof value === 'object' && value !== null) {
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => {
          return [key, redactKeys.has(key) ? REDACTED : sanitizeValue(entry)];
        }),
      );
    }
    return value;
  };

  const sanitizeStdoutLine = (line: string): string => {
    let decoded: unknown;
    try {
      decoded = JSON.parse(line);
    } catch {
      return sanitizeText(line);
    }
    return JSON.stringify(sanitizeValue(decoded));
  };

  const sanitizeTranscript = (transcript: Transcript): Transcript => {
    return {
      argv: transcript.argv.map(sanitizeText),
      exit: transcript.exit,
      header: transcript.header,
      protocol: transcript.protocol,
      stderr: sanitizeText(transcript.stderr),
      stdin: sanitizeText(transcript.stdin),
      stdout: transcript.stdout.map(sanitizeStdoutLine),
    };
  };

  return { sanitizeText, sanitizeTranscript, sanitizeValue };
}

/** @public */
export interface LeakCheckOptions {
  /** Literal values that must not appear, e.g. the recording host's home dir. */
  readonly forbidden: readonly string[];
  /**
   * Values that must not appear as a whole word, e.g. the host's OS user
   * name, which as a plain substring would match ordinary words. One shorter
   * than three characters is skipped, as {@link redactHostUser} skips it.
   */
  readonly forbiddenWords: readonly string[];
}

/**
 * @description Report anything a sanitized transcript still leaks: a forbidden literal, an
 * email other than {@link REDACTED_EMAIL}, or a token-shaped secret. An empty
 * array means clean. Used by the record script before writing, and by a guard
 * test over every committed fixture.
 *
 * @public
 */
export function findSanitizerLeaks(
  text: string,
  options: LeakCheckOptions,
): string[] {
  const leaks: string[] = [];

  for (const value of options.forbidden) {
    if (value.length > 1 && text.includes(value)) {
      leaks.push(`forbidden value: ${value}`);
    }
  }

  for (const word of options.forbiddenWords) {
    if (word.length >= 3 && wholeWordPattern(word).test(text)) {
      leaks.push(`forbidden word: ${word}`);
    }
  }

  for (const email of text.match(EMAIL_PATTERN) ?? []) {
    if (email !== REDACTED_EMAIL) {
      leaks.push(`email: ${email}`);
    }
  }

  for (const pattern of TOKEN_PATTERNS) {
    for (const token of text.match(pattern) ?? []) {
      leaks.push(`token: ${token.slice(0, 12)}…`);
    }
  }

  return leaks;
}
