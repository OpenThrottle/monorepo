---
name: Discriminated unions
description: A type whose shape depends on a status or kind field is a discriminated union, not one object with optional fields.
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
maxFindings: 5
---

House rule (docs/monorepo/code-style.md#discriminated-unions): data that can be in one of several
shapes is modelled as a discriminated union, so the type cannot represent a state the system is never
in.

Flag an `interface` or object type literal that this diff **adds** (or adds fields to) when **both**
hold:

1. it has a discriminant-like field — a string-literal union or enum-typed `status`, `kind`, `type`,
   `state`, `result`, `outcome`, or a `boolean` such as `ok`, `success`, `isError`; and
2. it has two or more optional (or `| null` / `| undefined`) fields whose presence depends on that
   field's value — e.g. `data?` only on success and `error?` only on failure.

Before flagging, read the code that builds or reads the type (in the diff or via Grep) and confirm
the dependency: a field set only in one branch of the discriminant, or read only after checking it.
Say in the message which states are impossible but representable (for example, "`status: 'loading'`
with `error` set").

Do not flag:

- a type whose optional fields are independent of the discriminant;
- a type that mirrors an external contract (a third-party API response, a generated GraphQL type, a
  DB row, a JSON file schema) — converting it is a parse-at-the-boundary job, not this diff's;
- GraphQL `@ObjectType`/`@InputType` classes and TypeORM entities;
- a type the diff did not add or change.

Severity `warning`. Give **no suggestion** (the fix spans several lines and its call sites); the
message names the variants the union should have, for example
`{ status: 'success'; data: T } | { status: 'error'; error: Error } | { status: 'loading' }`.

```ts
// flag: success with no data and error with data are both representable
interface FetchState<TData> {
  readonly data?: TData;
  readonly error?: Error;
  readonly status: 'error' | 'loading' | 'success';
}

// pass
type FetchState<TData> =
  | { readonly status: 'loading' }
  | { readonly data: TData; readonly status: 'success' }
  | { readonly error: Error; readonly status: 'error' };
```
