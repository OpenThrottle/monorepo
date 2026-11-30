/**
 * @description The plan-task failures suite's identity. The dataset is stored once with
 * `createEvalDatasetFromTrajectories`; re-creating it under the same name makes the next version.
 */
export const PLAN_TASK_FAILURES_DATASET_NAME = 'plan-task-failures-round-3';

export const PLAN_TASK_FAILURES_DATASET_DESCRIPTION = `The round-3 human fails (ADR Decision 12) plus the contrast passes the code graders must not fire on. Stratified by failure type, about 60/40 dev/test, with every plan's runs on one side.`;

export const PLAN_TASK_FAILURES_TARGET = 'plan_task';

/** @description OpenThrottle/monorepo, the repository every case was recorded in. */
export const PLAN_TASK_FAILURES_REPOSITORY_ID = `08619f7c-7b11-4aa2-ae72-3f57445e1f96`;

/** @description The rater whose signed-off labels the grader baseline scores against by default. */
export const PLAN_TASK_LABEL_RATER = 'openthrottle-developer';

/** @description Replay runs no agent; the run row still needs a driver and an auth mode. */
export const PLAN_TASK_FAILURES_REPLAY_DRIVER = 'replay';
