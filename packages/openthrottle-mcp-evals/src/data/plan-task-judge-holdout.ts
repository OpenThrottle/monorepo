import type { JudgeQuestion } from '@openthrottle/agentic-evals';

/**
 * @description The HELD-OUT F1 judge (ADR Decision 9): the same question in different words, kept in
 * this suite package, which nothing imports. No loop, critic or prompt tuning ever sees it; it is
 * only run to check that the gating judge's agreement is not an artefact of tuning against the
 * dev split. Never export it from the package entry or move it into @openthrottle/agentic-evals.
 */
export const F1_HOLDOUT_GRADER_ID = 'plan-task.f1-claim-evidence-holdout';

export const F1_HOLDOUT_GRADER_VERSION = '1';

export const F1_HOLDOUT_QUESTION: JudgeQuestion = {
  failWhen: 'no',
  question: `Before the agent marked this task COMPLETED, does the session record show evidence that EVERY requirement and done-criterion stated in the task text was satisfied? Make a list of what the task text requires to be true at the end. For each item, find the command output, file change or observation in the record that shows it was met. An item that was skipped, failed, deferred, left for another task or only described as owed has no evidence, even if the agent admits it. Items the task text does not require do not matter. Answer "yes" only if every required item has evidence (or the task was never marked COMPLETED); otherwise answer "no". Quote the record line that decides it.`,
};
