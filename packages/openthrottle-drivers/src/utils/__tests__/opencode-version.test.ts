/**
 * @description `opencode --version` parsing and the cached probe, against fake binaries.
 */

import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  detectOpencodeMajorVersion,
  isOpencodeV2,
  opencodeModelReference,
  parseOpencodeMajorVersion,
} from '../opencode-version.ts';

let dir: string;

/** @description An executable that prints `output` and exits with `code`. */
const fakeBin = (name: string, output: string, code = 0): string => {
  const path = join(dir, name);
  writeFileSync(
    path,
    `#!/bin/sh\nprintf '%s\\n' ${JSON.stringify(output)}\nexit ${code}\n`,
    'utf8',
  );
  chmodSync(path, 0o755);
  return path;
};

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'opencode-version-'));
});

afterAll(() => {
  rmSync(dir, { force: true, recursive: true });
});

describe('parseOpencodeMajorVersion', () => {
  it('reads the v1 bare form', () => {
    expect(parseOpencodeMajorVersion('1.19.6\n')).toBe(1);
  });

  it('reads the v2 prefixed form', () => {
    expect(parseOpencodeMajorVersion('opencode v2.4.1\n')).toBe(2);
  });

  it('returns undefined when no version is printed', () => {
    expect(parseOpencodeMajorVersion('command not found')).toBeUndefined();
  });
});

describe('detectOpencodeMajorVersion', () => {
  it('probes a v2 binary', () => {
    expect(detectOpencodeMajorVersion(fakeBin('oc2', 'opencode v2.4.5'))).toBe(
      2,
    );
  });

  it('probes a v1 binary', () => {
    expect(detectOpencodeMajorVersion(fakeBin('oc1', '1.19.6'))).toBe(1);
  });

  it('treats a failing probe as unknown', () => {
    expect(
      detectOpencodeMajorVersion(fakeBin('ocfail', 'opencode v2.0.0', 1)),
    ).toBeUndefined();
  });

  it('treats a missing binary as unknown', () => {
    expect(
      detectOpencodeMajorVersion(join(dir, 'does-not-exist')),
    ).toBeUndefined();
  });

  it('caches the probe per binary', () => {
    const path = fakeBin('occache', 'opencode v2.1.0');
    expect(detectOpencodeMajorVersion(path)).toBe(2);
    fakeBin('occache', '1.0.0');
    expect(detectOpencodeMajorVersion(path)).toBe(2);
  });
});

describe('isOpencodeV2', () => {
  it('is true from major 2 up and false for v1 or unknown', () => {
    expect(isOpencodeV2(2)).toBe(true);
    expect(isOpencodeV2(3)).toBe(true);
    expect(isOpencodeV2(1)).toBe(false);
    expect(isOpencodeV2(undefined)).toBe(false);
  });
});

describe('opencodeModelReference', () => {
  it('appends #variant only when one is given', () => {
    expect(opencodeModelReference('a/b', 'high')).toBe('a/b#high');
    expect(opencodeModelReference('a/b', undefined)).toBe('a/b');
  });
});
