---
name: Optional properties
description: >-
  A property a caller must always pass is typed `T | undefined`, not optional, so a forgotten value
  fails to type-check.
paths:
  - 'applications/**/*.{ts,tsx}'
  - 'packages/**/*.{ts,tsx}'
  - 'tools/**/*.{ts,tsx}'
ignore:
  - '**/__tests__/**'
  - '**/*.test.{ts,tsx}'
  - '**/*.d.ts'
  - '**/*.entity.ts'
  - '**/*.input.ts'
  - '**/*.object.ts'
---

House rule (docs/monorepo/code-style.md#optional-properties): optional properties are used extremely
sparingly. When forgetting a property would cause a bug, it is declared `prop: T | undefined`, which
keeps it nullable but forces every caller to pass it.

Flag an optional property signature (`prop?: T`) that this diff **adds** to an `interface` or object
type literal **only when you can name the bug a forgotten value causes**. Evidence that counts:

- the code that reads it treats `undefined` as a silent fallback that changes behaviour in a way a
  caller would not want (an identity, owner, tenant, auth, repository or plan id; a security or
  isolation setting; a path or cwd that falls back to the process cwd);
- every call site in the diff (or found with Grep) passes it, so it is optional only by accident;
- the reader throws, or returns an error, when it is missing.

State that bug in the message in one sentence. If you cannot, do not flag.

Do not flag:

- presentational React props with a sensible default (`className`, `variant`, `size`, `disabled`,
  `children`, event handlers such as `onClick`);
- options bags where every property is a tuning knob with a documented default (`timeoutMs`,
  `concurrency`, `limit`);
- properties mirroring an external contract that is optional there: a JSON or HTTP payload, a
  third-party API, a config file schema, a zod `.optional()` inferred type;
- GraphQL `@InputType`/`@ArgsType`/`@ObjectType` classes (`*.input.ts`, `*.object.ts`) and TypeORM entities;
- a line the diff did not add.

Severity `warning`. The suggestion is the line rewritten as `prop: T | undefined` (keep `readonly`
if present). Give no suggestion when the change would break call sites the diff does not touch;
say in the message that callers need updating instead.

```ts
// flag: a caller that forgets userId silently runs unauthenticated
interface AuthOptions {
  readonly userId?: string;
}

// pass
interface AuthOptions {
  readonly userId: string | undefined;
}
```
