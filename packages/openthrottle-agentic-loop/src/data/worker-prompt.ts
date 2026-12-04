/** @description Static copy for the worker prompt (docs/workflows/ot-loop-job.md § 3). */
export const WORKER_PROMPT_INTRO = `You are working one task from a plan, inside a git worktree at the repository root.`;

export const WORKER_PROMPT_REPOSITORY_RULES = `# Repository rules
Follow the repository's own AGENTS.md / CLAUDE.md / CONTRIBUTING.md. In particular, where they
apply: use the repo's generators before hand-writing files; no \`as\` casts or \`any\`; no deep package
imports; \`import type\` at the top level. You may run the project's checks for your own feedback,
one at a time.`;

export const WORKER_PROMPT_HARD_RULES = `# Hard rules
- Do NOT change any plan or task status in any tracker, and do NOT commit, push, or open a PR.
  The caller owns all of that.
- Do NOT edit files under .ot-loop/ other than the result file below.`;

export const WORKER_PROMPT_RESULT_INSTRUCTIONS = `# When you finish, write .ot-loop/result.json
Write a JSON object with this shape:

{
  "version": 1,
  "status": "done",
  "reason": "One paragraph summarizing what you did.",
  "commitMessage": "feat(scope): conventional commit header",
  "followUps": [
    {
      "title": "Short follow-up title",
      "description": "What the follow-up needs.",
      "category": "implementation"
    }
  ]
}

Field notes:
- version: always the number 1.
- status: "done" when the task is finished, "blocked" when you cannot finish it.
  A "blocked" or "skipped" result DISCARDS your uncommitted changes: the caller saves them to
  .ot-loop/patches/<taskId>.patch and resets the worktree, so later tasks will not see them. In
  reason, do not describe a change as present; say it is only in the discarded patch.
- reason: 1 to 2000 characters. Required for every status.
- commitMessage: a conventional-commit message (header, optional body) or null. Do not add
  Plan-Id or Task-Id footers or any attribution trailers.
- followUps: work the task revealed, at most 10 items; use [] when there is none. Each item has
  title (1 to 200 characters), description (up to 4000 characters) and category (string or null).

- verification: include it ONLY when this prompt has a "# Verifying UI changes" section; otherwise
  omit it. Shape: { "kind": "ui", "status": "passed" | "failed" | "unavailable", "reason": "...",
  "evidence": [".ot-loop/evidence/<name>.png"] }. status is "passed" only when every ui: line held,
  "failed" when a check ran and did not hold, "unavailable" when you could not check in a browser.
  reason is 1 to 2000 characters. evidence lists at most 20 relative paths under
  .ot-loop/evidence/ (use [] when there are none).

Write it last. If you cannot finish, write status "blocked" with the reason.`;

export const WORKER_PROMPT_TOOLS_HEADING = `# Tools available in this run`;

export const WORKER_PROMPT_TOOLS_INTRO = `These MCP servers are pre-approved for this run. They are optional: the shell is always available.`;

export const WORKER_PROMPT_UI_HEADING = `# Verifying UI changes`;

export const WORKER_PROMPT_UI_LINES_INTRO = `This task has acceptance lines that ask for a browser check:`;

export const WORKER_PROMPT_UI_AVAILABLE_SERVER = `An app server is ALREADY running at {baseUrl}. Do not start, stop or restart a server.`;

export const WORKER_PROMPT_UI_SIGNED_IN = `It is already signed in: the sign-in state is saved as a Playwright storage state at {storageStatePath}. Do not sign in yourself.`;

export const WORKER_PROMPT_UI_NO_SIGN_IN = `The app needs no sign-in. Do not sign in yourself.`;

export const WORKER_PROMPT_UI_CHECK_EACH = `Check each line above in a real browser.`;

export const WORKER_PROMPT_UI_WITH_PLAYWRIGHT = `Use the playwright tool: open pages on the running server (load the storage state above if there is one), look at what each line describes, and take a full-page screenshot per check.`;

export const WORKER_PROMPT_UI_WITH_CLI = `Run \`{verifyCommand} --path <path> [--expect-testid <id>] [--expect-role <role[:name]>] [--expect-text <text>]\` (repeat --path and the --expect-* flags as needed). OT_LOOP_UI_BASE_URL, OT_LOOP_UI_STORAGE_STATE and OT_LOOP_UI_EVIDENCE_DIR are already set in your shell, so pass only the path and what you expect to see. A redirect away from the path fails the check unless you pass --allow-redirect. Example for a line about /evals: \`{verifyCommand} --path /evals --expect-testid evals-toolbar\``;

export const WORKER_PROMPT_UI_PLAYWRIGHT_ONLY = `This repo configures no verify command, so the playwright tool is the only way to check.`;

export const WORKER_PROMPT_UI_NO_BROWSER_REASON = `no browser tool was resolved for this run and the repo configures no verify command`;

export const WORKER_PROMPT_UI_EVIDENCE = `Save every screenshot under {evidenceDir}/.`;

export const WORKER_PROMPT_UI_REPORT = `Then fill "verification" in .ot-loop/result.json: status "passed" only if every ui: line held; status "failed" with a reason saying what you saw instead if any line did not hold. List the screenshots in "evidence".`;

export const WORKER_PROMPT_UI_UNAVAILABLE_REASON = `A browser check is not possible in this run: {reason}`;

export const WORKER_PROMPT_UI_UNAVAILABLE_INSTRUCTIONS = `Finish the code work normally, then set "verification" in .ot-loop/result.json to { "kind": "ui", "status": "unavailable", "reason": {reasonJson}, "evidence": [] }. Never write status "blocked" for lack of a browser: a blocked result discards your uncommitted changes, and the task would lose all of its work.`;

export const WORKER_PROMPT_UI_NO_SERVER_REASON = `no UI server was provided for this task`;

export const WORKER_PROMPT_UI_FAILURE_HEADING = `# Previous attempt failed UI verification`;

export const WORKER_PROMPT_UI_FAILURE_REASON = `Reason: {reason}`;

export const WORKER_PROMPT_UI_FAILURE_EVIDENCE = `Evidence:`;

export const WORKER_PROMPT_UI_FAILURE_ADVICE = `Fix the cause, check the ui: lines again and report the new result in "verification".`;
