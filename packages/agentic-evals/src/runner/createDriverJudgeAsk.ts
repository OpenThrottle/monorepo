import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type {
  DriverReasoningEffortsValue,
  DriversValue,
} from '@openthrottle/openthrottle-drivers';
import {
  DRIVERS,
  getDriver,
  runDriverAsync,
} from '@openthrottle/openthrottle-drivers';

import type { JudgeAsk } from '../utils/judge-grader.ts';

/**
 * @description Options of {@link createDriverJudgeAsk}. `env` is merged over the child's
 * environment (a binary override, credentials).
 * @public
 */
export interface CreateDriverJudgeAskOptions {
  readonly driverId: DriversValue;
  readonly effort: DriverReasoningEffortsValue | undefined;
  readonly env: Readonly<Record<string, string>> | undefined;
  readonly model: string | undefined;
  readonly timeoutMs: number;
}

const DRIVER_ERROR = '<promise>ERROR</promise>';

/**
 * @description True when `value` names an OpenThrottle driver, so a CLI flag can pick the judge.
 * @public
 */
export const isDriverId = (value: string): value is DriversValue => {
  return Object.values(DRIVERS).some((driver) => {
    return driver === value;
  });
};

/**
 * @description A {@link JudgeAsk} that runs the judge through an OpenThrottle driver, the same way
 * plan runs launch a CLI. Each question runs in a fresh empty temp directory, so the judge has no
 * repository to read or change, and the directory is removed afterwards. A timeout or abort rejects.
 * @public
 */
export const createDriverJudgeAsk = (
  options: CreateDriverJudgeAskOptions,
): JudgeAsk => {
  const driver = getDriver(options.driverId);

  return async (prompt) => {
    const cwd = await mkdtemp(join(tmpdir(), 'ot-judge-'));

    try {
      const text = await runDriverAsync(driver, {
        cwd,
        effort: options.effort,
        env: options.env,
        iteration: 1,
        model: options.model,
        prompt,
        timeoutMs: options.timeoutMs,
      });

      if (text.includes(DRIVER_ERROR)) {
        throw new Error(
          `the ${options.driverId} judge run timed out or was aborted`,
        );
      }

      return text;
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  };
};
