/**
 * @description Check file loading (docs/openthrottle/agentic-pr-checks.md § 1): one Markdown file
 * per rule, YAML frontmatter, the body is the instruction.
 */
import { isRecord, toErrorMessage } from '@openthrottle/nodejs-utils';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

import {
  CHECK_DIRECTORIES,
  CHECK_LIMITS,
  CHECK_MODEL_ALIASES,
  MAX_CHECKS,
  RESERVED_CHECK_FILE_NAMES,
} from '../data/limits.ts';
import type {
  CheckConfigError,
  CheckDefinition,
  CheckSourceFile,
  LoadedChecks,
} from '../types/check.ts';
import { CHECK_MODES } from '../types/check.ts';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const KNOWN_KEYS: ReadonlySet<string> = new Set([
  'description',
  'ignore',
  'maxFindings',
  'mode',
  'model',
  'name',
  'paths',
]);

const globList = z.array(z.string().trim().min(1)).max(CHECK_LIMITS.globsMax);

const frontmatterSchema = z.object({
  description: z.string().trim().min(1).max(CHECK_LIMITS.descriptionMaxLength),
  ignore: globList.default([]),
  maxFindings: z
    .number()
    .int()
    .min(1)
    .max(CHECK_LIMITS.maxFindingsMax)
    .default(CHECK_LIMITS.maxFindingsDefault),
  mode: z
    .enum([CHECK_MODES.advisory, CHECK_MODES.blocking])
    .default(CHECK_MODES.advisory),
  model: z
    .string()
    .refine((value) => CHECK_MODEL_ALIASES.includes(value), {
      message: `model must be one of ${CHECK_MODEL_ALIASES.join(', ')}`,
    })
    .optional(),
  name: z.string().trim().min(1).max(CHECK_LIMITS.nameMaxLength),
  paths: globList.min(1).default(['**/*']),
});

/** @public */
export type ParseCheckFileResult =
  | { readonly check: CheckDefinition; readonly kind: 'ok' }
  | { readonly error: CheckConfigError; readonly kind: 'error' };

/**
 * @description Splits a file into its frontmatter text and body; `undefined` when the file does not
 * open with a closed `---` block.
 */
const splitFrontmatter = (
  content: string,
): { readonly body: string; readonly frontmatter: string } | undefined => {
  const lines = content.replace(/^\uFEFF/u, '').split(/\r?\n/);

  if (lines[0]?.trim() !== '---') {
    return undefined;
  }

  const close = lines.findIndex((line, index) => {
    return index > 0 && line.trim() === '---';
  });

  if (close === -1) {
    return undefined;
  }

  return {
    body: lines
      .slice(close + 1)
      .join('\n')
      .trim(),
    frontmatter: lines.slice(1, close).join('\n'),
  };
};

/**
 * @description The slug of a check path, or `undefined` when the file name is not a kebab-case
 * `.md` name.
 * @public
 */
export const slugOfCheckPath = (path: string): string | undefined => {
  const fileName = path.split('/').at(-1) ?? '';

  if (!fileName.endsWith('.md')) {
    return undefined;
  }

  const slug = fileName.slice(0, -'.md'.length);

  return SLUG_PATTERN.test(slug) ? slug : undefined;
};

const readFrontmatter = (
  text: string,
):
  | { readonly data: Record<string, unknown>; readonly kind: 'ok' }
  | { readonly kind: 'error'; readonly message: string } => {
  try {
    const parsed: unknown = parseYaml(text);

    if (!isRecord(parsed)) {
      return { kind: 'error', message: `frontmatter is not a YAML mapping` };
    }

    return { data: parsed, kind: 'ok' };
  } catch (error) {
    return {
      kind: 'error',
      message: `frontmatter is not valid YAML: ${toErrorMessage(error)}`,
    };
  }
};

const describeIssues = (error: z.ZodError): string => {
  return error.issues
    .map((issue) => {
      const key = issue.path.join('.');

      return key === '' ? issue.message : `${key}: ${issue.message}`;
    })
    .join('; ');
};

/**
 * @description Parses one check file. Unknown frontmatter keys become warnings, never errors, so a
 * Continue check carrying keys this runner does not know still runs.
 * @public
 */
export const parseCheckFile = (file: CheckSourceFile): ParseCheckFileResult => {
  const slug = slugOfCheckPath(file.path);
  const fail = (message: string): ParseCheckFileResult => {
    return { error: { message, path: file.path, slug }, kind: 'error' };
  };

  if (slug === undefined) {
    return fail(`the file name must be a kebab-case slug ending in .md`);
  }

  const split = splitFrontmatter(file.content);

  if (split === undefined) {
    return fail(`the file must open with a --- frontmatter block`);
  }

  const frontmatter = readFrontmatter(split.frontmatter);

  if (frontmatter.kind === 'error') {
    return fail(frontmatter.message);
  }

  const parsed = frontmatterSchema.safeParse(frontmatter.data);

  if (!parsed.success) {
    return fail(describeIssues(parsed.error));
  }

  if (split.body === '') {
    return fail(`the check has no instruction body`);
  }

  const warnings = Object.keys(frontmatter.data)
    .filter((key) => !KNOWN_KEYS.has(key))
    .map((key) => `unknown frontmatter key "${key}" was ignored`);

  return {
    check: {
      body: split.body,
      description: parsed.data.description,
      ignore: parsed.data.ignore,
      maxFindings: parsed.data.maxFindings,
      mode: parsed.data.mode,
      model: parsed.data.model,
      name: parsed.data.name,
      paths: parsed.data.paths,
      slug,
      sourcePath: file.path,
      warnings,
    },
    kind: 'ok',
  };
};

/**
 * @description True for a path a check loader reads: a `.md` file directly inside a check folder,
 * other than the reserved names.
 * @public
 */
export const isCheckFilePath = (path: string): boolean => {
  const separator = path.lastIndexOf('/');
  const directory = path.slice(0, separator);
  const fileName = path.slice(separator + 1);

  return (
    CHECK_DIRECTORIES.includes(directory) &&
    fileName.endsWith('.md') &&
    !RESERVED_CHECK_FILE_NAMES.has(fileName)
  );
};

/**
 * @description Loads every check file. A slug defined in two folders is an error for that slug, and
 * neither file runs. More than {@link MAX_CHECKS} valid checks is an error for every check, so adding
 * one is a visible cost decision.
 * @public
 */
export const loadChecks = (files: readonly CheckSourceFile[]): LoadedChecks => {
  const candidates = files.filter((file) => isCheckFilePath(file.path));
  const results = candidates.map(parseCheckFile);
  const errors: CheckConfigError[] = [];
  const bySlug = new Map<string, CheckDefinition[]>();

  for (const result of results) {
    if (result.kind === 'error') {
      errors.push(result.error);
      continue;
    }

    bySlug.set(result.check.slug, [
      ...(bySlug.get(result.check.slug) ?? []),
      result.check,
    ]);
  }

  const checks: CheckDefinition[] = [];

  for (const [slug, defined] of bySlug) {
    const [only, ...others] = defined;

    if (only !== undefined && others.length === 0) {
      checks.push(only);
      continue;
    }

    errors.push({
      message: `the slug is defined more than once (${defined.map((check) => check.sourcePath).join(', ')}); neither runs`,
      path: defined[0]?.sourcePath ?? slug,
      slug,
    });
  }

  if (checks.length > MAX_CHECKS) {
    return {
      checks: [],
      errors: [
        ...errors,
        ...checks.map((check) => {
          return {
            message: `the repository defines ${checks.length} checks; at most ${MAX_CHECKS} may run`,
            path: check.sourcePath,
            slug: check.slug,
          };
        }),
      ],
    };
  }

  return {
    checks: checks.toSorted((a, b) => a.slug.localeCompare(b.slug)),
    errors,
  };
};
