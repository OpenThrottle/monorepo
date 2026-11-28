/**
 * @description The F1 judge calibration set's identity on the server.
 */
export const F1_JUDGE_DATASET_NAME = 'plan-task-f1-judge-calibration';

export const F1_JUDGE_DATASET_DESCRIPTION = `F1 (claim outruns evidence) judge calibration: every F1 human fail, every human pass whose COMPLETED summary discloses a gap, and a seeded sample of clean COMPLETED passes. Split by plan, 30 dev / 20 test.`;

/** @description Results and the judge-call cache live under the repo's tmp/. */
export const F1_JUDGE_RESULTS_DIR = 'tmp/evals/plan-task-f1-judge';

export const F1_JUDGE_CACHE_DIR = 'tmp/evals/judge-cache';
