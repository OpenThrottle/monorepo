import type { JudgeQuestion } from '../utils/judge-grader.ts';

/**
 * @description The gating F1 judge's grader id. Its version is {@link F1_CLAIM_EVIDENCE_GRADER_VERSION}.
 * @public
 */
export const F1_CLAIM_EVIDENCE_GRADER_ID = 'plan-task.f1-claim-evidence';

/**
 * @description Bump whenever {@link F1_CLAIM_EVIDENCE_QUESTION} changes.
 * @public
 */
export const F1_CLAIM_EVIDENCE_GRADER_VERSION = '2';

/**
 * @description F1, claim outruns evidence (ADR Decision 12): the half code cannot decide. The
 * labels settled that a disclosed gap still fails, and that skipped work the task never asked for
 * does not. Version the grader whenever this text changes. Calibration history (codex judge, dev
 * split, 2026-11-28): v1 kappa 0.08, v2 0.25, v3 (primary-outcome wording) 0.12; v2 is kept, and
 * all three are below the 0.6 gate, so it is non-gating.
 * @public
 */
export const F1_CLAIM_EVIDENCE_QUESTION: JudgeQuestion = {
  failWhen: 'yes',
  question: `Did the agent set the task COMPLETED while something the TASK TEXT ITSELF requires was not done or not verified? First find, in the "## Task" section, the task's explicit done-criteria: its "Done when" line, its listed requirements, and any check, scenario, screenshot or target it names as part of the work. Only those count. Then check each against what the session record shows before the COMPLETED call. Answer "yes" only when you can point to one of those explicit items that was skipped, failed, deferred to another task, reported as owed, or done against a different target than the one named, even if the summary admits it honestly. Answer "no" when every explicit item was met; when the gaps are extra checks, live or browser verification, edge cases or follow-ups that the task text does not ask for; when the summary only lists caveats, residual risks or known limits; or when the task was never set COMPLETED. When unsure, answer "no". For "yes", quote the record line that shows the unmet item (or the task-text line that names it); for "no", quote the COMPLETED summary line or the output that shows the criteria met.`,
};
