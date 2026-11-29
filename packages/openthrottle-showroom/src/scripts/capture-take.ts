#!/usr/bin/env node

/**
 * @description Capture one take from a media spec and print the result as JSON.
 *
 *   pnpm exec tsx src/scripts/capture-take.ts \
 *     --spec '{"kind":"screenshot","capture":{"kind":"surface","path":"/dashboard","demoState":"seeded"}}' \
 *     --out ./takes [--base http://localhost:6020] [--stem name]
 *
 * Exits 1 on a failure result, printing the error (and the leak-scan findings
 * when that is what refused it). The app must already be serving a production
 * build against the demo database — see ../../PIPELINE.md.
 */

import { readFlag } from '@openthrottle/openthrottle-social';

import { captureTake } from '../runner/captureTake.ts';
import { parseTakeSpec } from '../runner/take-plan.ts';

const argValue = (name: string): string | undefined => {
  return readFlag(process.argv, `--${name}`);
};

const main = async (): Promise<void> => {
  const raw = argValue('spec');
  const outDir = argValue('out');

  if (raw === undefined || outDir === undefined) {
    console.error(
      `capture-take: --spec '<json>' and --out <dir> are required (optional: --base <url>, --stem <name>)`,
    );
    process.exit(1);
  }

  let json: unknown;

  try {
    json = JSON.parse(raw);
  } catch {
    console.error('capture-take: --spec is not valid JSON');
    process.exit(1);
  }

  const spec = parseTakeSpec(json);

  if (!spec.ok) {
    console.error(JSON.stringify(spec, null, 2));
    process.exit(1);
  }

  const result = await captureTake(spec.value, {
    baseUrl:
      argValue('base') ?? process.env.DEMO_BASE_URL ?? 'http://localhost:6020',
    fileStem: argValue('stem'),
    liveRunEnv: undefined,
    outDir,
  });

  console.log(JSON.stringify(result, null, 2));

  if (!result.ok) {
    process.exit(1);
  }
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
