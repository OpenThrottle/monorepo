# Agentic PR checks

Each `*.md` file in this folder (other than this README and `_template.md`) is one **check**: a rule
that an agent applies to a pull request's diff. The result is posted as its own GitHub check run,
`ot-check/<slug>`, with line annotations and committable suggestions. Checks run only on PRs that
carry the `ot-checks` label, and only after the PR leaves draft.

```markdown
---
name: Readonly properties
description: Object type properties are readonly unless genuinely mutable.
paths:
  - 'applications/**/*.{ts,tsx}'
  - 'packages/**/*.{ts,tsx}'
---

Flag an object type or interface property, added or changed in this diff, that has no `readonly`
modifier and that nothing in the diff mutates. See docs/monorepo/code-style.md#readonly-properties.
```

- The slug is the file name and must be kebab-case. Renaming the file starts a new check.
- Only `name` and `description` are required. Files from Continue's `.continue/checks/` work
  unchanged; unknown frontmatter keys produce a warning and are otherwise ignored.
- Do not describe the output format. The runner adds that frame itself.
- Every check starts `mode: advisory`, so it never turns a PR red. Promotion to `blocking` needs
  measured precision.
- Checks are read from the PR's **base** commit, so editing one takes effect only after it merges.

Try a check before it merges (a PR's base commit does not have it yet): `GITHUB_TOKEN=… pnpm run
pr-checks -- --repo <owner>/<name> --pr <n> --dry-run --checks-dir .agents/checks` runs your
working-tree checks on any PR, even a merged or unlabelled one, and prints what it would post.

Full format, verdict schema, trigger and promotion rules:
[docs/openthrottle/agentic-pr-checks.md](../../docs/openthrottle/agentic-pr-checks.md).
