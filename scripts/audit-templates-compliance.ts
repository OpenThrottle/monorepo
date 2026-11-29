/**
 * Flags .tsx files that may need alignment with generator templates and
 * docs/monorepo/code-style.md (default exports in component paths, missing React import).
 * See docs/tools/templates/AGENT_USAGE.md § Rule → Generator Matrix for the
 * full rule-per-generator mapping. Does not modify files.
 */

import { readFileSync } from 'fs';
import { globSync } from 'glob';
import path from 'path';

import { createLogger } from './utils/logger.ts';

const logger = createLogger();

const ROOT = process.cwd();

/** @description Paths that typically allow default export (routes, layout, entry). */
const ALLOW_DEFAULT_EXPORT_PATH =
  /(?:routes|route\.tsx|root\.tsx|entry\.|_layout|layout\.tsx|app[/\\]routes)/i;

/**
 * @description In-scope globs for component/UI code: application route trees and package
 * sources — the two places generator-produced components land. `.tsx` only, so
 * non-component `.ts` and any build output outside these trees are skipped;
 * co-located `__tests__` files under them ARE scanned.
 */
const IN_SCOPE_GLOBS = [
  'applications/*/app/**/*.tsx',
  'packages/*/src/**/*.tsx',
];

interface Flag {
  readonly file: string;
  readonly reason: string;
}

/**
 * @description Returns true if the file path is likely a route/layout/entry (default export allowed).
 */
function isAllowedDefaultExportPath(filePath: string): boolean {
  const normalized = path.relative(ROOT, filePath);
  return ALLOW_DEFAULT_EXPORT_PATH.test(normalized);
}

/**
 * @description Returns true if content looks like it contains JSX.
 */
function hasJsx(content: string): boolean {
  return /<[A-Za-z][\w.-]*[\s/>]|<\s*\/\s*\w+/.test(content);
}

/**
 * @description Returns true if content uses React (JSX) but does not use the required import.
 */
function missingReactImport(content: string): boolean {
  if (!hasJsx(content)) return false;
  return !/import\s+\*\s+as\s+React\s+from\s+['"]react['"]/.test(content);
}

/**
 * @description Returns true if content has default export (and path is not in allowed list).
 */
function hasDisallowedDefaultExport(
  content: string,
  filePath: string,
): boolean {
  if (!/export\s+default\s+/.test(content)) return false;
  return !isAllowedDefaultExportPath(filePath);
}

function run(): void {
  const flags: Flag[] = [];

  for (const pattern of IN_SCOPE_GLOBS) {
    const files = globSync(pattern, { absolute: true, cwd: ROOT });
    for (const file of files) {
      let content: string;
      try {
        content = readFileSync(file, 'utf-8');
      } catch {
        continue;
      }

      const relativePath = path.relative(ROOT, file);
      if (hasDisallowedDefaultExport(content, file)) {
        flags.push({
          file: relativePath,
          reason: `default export in component-like path (use a named export — code-style.md#no-default-exports)`,
        });
      }

      if (missingReactImport(content)) {
        flags.push({
          file: relativePath,
          reason: `JSX present but missing \`import * as React from 'react'\` (code-style.md#general)`,
        });
      }
    }
  }

  if (flags.length === 0) {
    logger.success(
      'No files flagged. See docs/tools/templates/AGENT_USAGE.md for the full rule mapping.',
    );
    return;
  }

  logger.warn('Flagged files (candidates for manual review):');
  logger.blank();

  for (const { file, reason } of flags) {
    logger.info(file);
    logger.detail(`→ ${reason}`);
  }

  logger.blank();
  logger.info(
    `Total: ${flags.length} flag(s). See docs/tools/templates/AGENT_USAGE.md.`,
  );
}

run();
