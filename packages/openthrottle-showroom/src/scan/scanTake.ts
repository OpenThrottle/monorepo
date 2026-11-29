/**
 * @description The leak scan for one captured take, as a function rather than a
 * CLI. `leak-scan.ts` scans an episode's whole output directory and exits; a take
 * is gated before its asset is written, so the verdict has to come back as data.
 *
 * Same rules, same text source: what the DOM rendered, scanned as `frame` text.
 */

import type { Finding } from './scanText.ts';
import { scanText } from './scanText.ts';

/**
 * @description The verdict on one take. `ok` is true exactly when there are no
 * errors; warnings are reported and never fatal.
 * @public
 */
export interface TakeScan {
  readonly errors: readonly Finding[];
  readonly ok: boolean;
  readonly warnings: readonly Finding[];
}

export interface TakeScanSource {
  readonly name: string;
  readonly text: string;
}

/**
 * @description Scan the text a take put on screen. A finding repeated across
 * sources (the same token on three beats) is reported once.
 */
export const scanTake = (sources: readonly TakeScanSource[]): TakeScan => {
  const seen = new Set<string>();
  const findings: Finding[] = [];

  for (const source of sources) {
    for (const finding of scanText(source.name, source.text, 'frame')) {
      const key = `${finding.severity}:${finding.rule}:${finding.match}`;

      if (!seen.has(key)) {
        seen.add(key);
        findings.push(finding);
      }
    }
  }

  const errors = findings.filter((finding) => finding.severity === 'error');
  const warnings = findings.filter((finding) => finding.severity === 'warn');

  return { errors, ok: errors.length === 0, warnings };
};
