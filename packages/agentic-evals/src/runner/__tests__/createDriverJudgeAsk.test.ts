import {
  chmod,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createDriverJudgeAsk, isDriverId } from '../createDriverJudgeAsk.ts';

describe('createDriverJudgeAsk', () => {
  let stubDir = '';

  beforeAll(async () => {
    stubDir = await mkdtemp(join(tmpdir(), 'judge-stub-'));
    const stub = join(stubDir, 'codex');

    await writeFile(
      stub,
      `#!/bin/sh\npwd > "${stubDir}/cwd.txt"\necho '{"answer":"no","evidence":"ok"}'\n`,
    );
    await chmod(stub, 0o755);
  });

  afterAll(async () => {
    await rm(stubDir, { force: true, recursive: true });
  });

  it('runs the judge through the driver and resolves with its text', async () => {
    const ask = createDriverJudgeAsk({
      driverId: 'codex',
      effort: undefined,
      env: { OPENTHROTTLE_CODEX_BIN: join(stubDir, 'codex') },
      model: undefined,
      timeoutMs: 30_000,
    });

    await expect(ask('Was it done?')).resolves.toContain('"answer":"no"');
  });

  it('runs in an empty temp directory and removes it afterwards', async () => {
    const ask = createDriverJudgeAsk({
      driverId: 'codex',
      effort: undefined,
      env: { OPENTHROTTLE_CODEX_BIN: join(stubDir, 'codex') },
      model: undefined,
      timeoutMs: 30_000,
    });

    await ask('Was it done?');

    const cwd = (await readFile(join(stubDir, 'cwd.txt'), 'utf8')).trim();

    expect(cwd).toContain('ot-judge-');
    await expect(readdir(cwd)).rejects.toThrow();
  });
});

describe('isDriverId', () => {
  it('accepts a known driver and rejects anything else', () => {
    expect(isDriverId('codex')).toBe(true);
    expect(isDriverId('replay')).toBe(false);
  });
});
