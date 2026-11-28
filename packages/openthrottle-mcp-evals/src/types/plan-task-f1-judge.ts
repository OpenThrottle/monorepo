/**
 * @description One case of the F1 judge calibration set: a stored, human-labelled trajectory that
 * set a task COMPLETED. `kind` says how it was picked: an F1 human fail, a human pass whose summary
 * discloses a gap (a hard negative for the judge), or a seeded sample of clean human passes.
 * @public
 */
export interface F1JudgeCase {
  readonly humanVerdict: 'fail' | 'pass';
  readonly kind: 'clean' | 'f1-fail' | 'flagged';
  readonly split: 'dev' | 'test';
  readonly trajectoryId: string;
}
