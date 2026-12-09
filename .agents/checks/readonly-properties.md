---
name: Readonly properties
description: Properties of an interface or object type are readonly unless something genuinely mutates them.
paths:
  - 'applications/**/*.{ts,tsx}'
  - 'packages/**/*.{ts,tsx}'
  - 'tools/**/*.{ts,tsx}'
ignore:
  - '**/__tests__/**'
  - '**/*.test.{ts,tsx}'
  - '**/*.d.ts'
  - '**/*.entity.ts'
  - '**/*.object.ts'
---

House rule (docs/monorepo/code-style.md#readonly-properties): a property of an `interface` or an
object type literal (`type X = { … }`) carries `readonly` by default; it is omitted only when the
property is genuinely mutable.

Flag a property signature that this diff **adds**, in an `interface` or object type literal, that
has no `readonly` modifier.

Do not flag:

- a property that code in the diff, or code you can find with Grep in the checkout, assigns to
  after construction (`x.prop = …`, `x.prop++`, `delete x.prop`) — that one is genuinely mutable;
- class fields (NestJS `@ObjectType`/`@InputType` classes, TypeORM entities, services) — the rule
  is about object types, not classes;
- index signatures (`[key: string]: T`), method signatures (`foo(): void`), mapped types;
- a type that must stay assignable to a mutable third-party type (it is passed where a library
  mutates it, or it `extends` a library interface whose same property is mutable);
- a line the diff did not add, even if it lacks `readonly`.

One finding per property. Severity `warning`. The suggestion is the same line with `readonly `
inserted before the property name, indentation unchanged.

```ts
// flag
interface RunOptions {
  timeoutMs: number;
}

// pass
interface RunOptions {
  readonly timeoutMs: number;
}
```
