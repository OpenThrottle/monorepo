import { isRecord } from '@openthrottle/nodejs-utils';

import { OT_LOOP_CONFIG_PATH } from '../data/constants.ts';
import type {
  UiVerificationAuth,
  UiVerificationConfigRead,
} from '../types/ui-verification.ts';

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

  return {
    config: {
      auth: auth.auth,
      baseUrl,
      readyPath,
      serve: { start: start.commands, stop: stop.commands },
    },
    kind: 'ok',
  };
};
