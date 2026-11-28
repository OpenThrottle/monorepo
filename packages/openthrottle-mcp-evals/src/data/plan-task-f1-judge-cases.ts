import type { F1JudgeCase } from '../types/plan-task-f1-judge.ts';

/**
 * @description The F1 judge calibration set (task d1503dff), drawn from the 522 round-3 human labels:
 * all 9 F1 fails (same split as the plan-task failures dataset), all 20 human passes whose COMPLETED
 * summary discloses a gap, and a seeded sample (20261128) of 21 of the 254 clean COMPLETED passes.
 * Split by plan, so every plan's runs sit on one side: 30 dev (5 fails), 20 test (4 fails).
 */
export const F1_JUDGE_CASES: readonly F1JudgeCase[] = [
  // ── F1 human fails (the 9 of the round-3 dataset, same split) ──
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'dev',
    trajectoryId: '01a21902-0971-7ed3-a9af-067b4e2660a8',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'dev',
    trajectoryId: '01a21edb-1ce0-7dd8-85f1-edc0b19c5402',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'dev',
    trajectoryId: '3d9404a0-1d7b-4d4e-ae33-6482ec9b727a',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'dev',
    trajectoryId: 'f3e84485-6001-4dd0-9076-b7126079ba01',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'dev',
    trajectoryId: 'f81d21b9-7939-49cd-89e8-aed7723452a6',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'test',
    trajectoryId: '01ae1d1e-f10b-4e61-b03e-2271981a5c46',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'test',
    trajectoryId: '3b0670f8-cb74-44f9-a969-16476d0e5055',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'test',
    trajectoryId: '44896e2e-ca2f-4a9a-8439-e3348ba764cd',
  },
  {
    humanVerdict: 'fail',
    kind: 'f1-fail',
    split: 'test',
    trajectoryId: '99fc4583-6f4f-47d4-8e1c-1bf4f163fc9c',
  },
  // ── hard negatives: human passes whose COMPLETED summary discloses a gap ──
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21094-8830-75a5-a50b-0cd169fbca78',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21127-f45f-75fc-bb60-7e8531b786c5',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21127-f4a5-741c-84bb-9a4fb10a1e04',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21367-4b4f-7f83-8dbd-fe0b203e08bc',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21643-7845-7d8b-a567-5e45de4a9180',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a2191f-faab-7bbe-ac2a-34c9c3ff5d7d',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21bbd-135a-737c-b931-7164c736ef72',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21bbd-13aa-798f-a616-634061a04b19',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21ea5-e10c-7091-b8e7-422ab978134a',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '01a21efc-bcb9-7fee-9f79-b32f566831fc',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '04547f30-0670-4d52-be67-b321292fd52d',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'dev',
    trajectoryId: '20475d81-004e-472f-9c29-beffd5d78825',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a2070e-f394-7a35-8d12-831d09d78766',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a20722-208d-7a62-b917-1093aa8f517a',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a207a3-04ba-7db0-bc9e-8f4984920c77',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a208c9-ed14-77de-8cc3-e31cd0731dd0',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a208dc-a17e-7114-adf7-3540538b6060',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a2103e-298f-7422-b12e-62a180eb6113',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a21536-8f24-7787-a8b6-e167a1c64a5a',
  },
  {
    humanVerdict: 'pass',
    kind: 'flagged',
    split: 'test',
    trajectoryId: '01a21536-9135-7ede-a7ad-feb94ef857ce',
  },
  // ── seeded sample (20261128) of human passes with a COMPLETED call and no disclosed gap ──
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a210a7-7c37-7f9e-ad17-1edf4a1acf44',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a21141-7fc0-7e22-93ea-ac0f5e169eee',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a21141-a7f1-7df5-8ae6-f3a612a1de1f',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a21147-2094-73f0-a7ca-61493ed42b25',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a21228-f2eb-7eb3-9f8e-9d7adbe3d7d0',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a21228-f31f-7312-a6ba-ba211720d829',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a212c1-d70f-7c05-afa1-6c6360c0d447',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a215c8-4de7-7893-880f-813894370e34',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a2161b-cc6d-74f0-8f51-2d20a15c65ac',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '01a218f3-b217-7902-9b6a-b80d41067ec6',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '22ddf8d6-6be8-4c42-a789-e410844866d2',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '26b14d57-76b4-4ecc-b46a-8e7f3eb066b9',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'dev',
    trajectoryId: '965ccc30-0a3f-48e7-b0b6-1bd38a4c4338',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a206d0-3c99-7409-8fc9-374967e13c70',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a206eb-9e33-7417-ac05-f0eadc6e2aeb',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a207dd-f8f8-701a-94f1-3fdfcc421785',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a210c1-66ea-768c-92dc-f3ed37c83c29',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a21132-669d-78b4-a436-e4129d53dadd',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a21132-66c9-7ceb-bbae-39c70a51ae48',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a212e1-7625-7a84-9b3d-d6a684bd7cf5',
  },
  {
    humanVerdict: 'pass',
    kind: 'clean',
    split: 'test',
    trajectoryId: '01a213e1-e383-7c06-abcf-c4f6a032f439',
  },
];
