/**
 * @description The GraphQL I/O the trajectory-replay suites share (plan-task failures and the F1
 * judge calibration): load a stored trajectory with the earlier segments of its plan run, store a
 * dataset from trajectories, record a run with its trials and grades, and calibrate a judge over a
 * recorded run.
 */

import { isRecord } from '@openthrottle/nodejs-utils';
import type { AtifTrajectory } from '@openthrottle/openthrottle-agentic-utils';
import { parseAtifTrajectoryJson } from '@openthrottle/openthrottle-agentic-utils';

/**
 * @description One GraphQL call; resolves with `data`, rejects on transport or GraphQL errors.
 * @public
 */
export type GraphqlFn = (
  query: string,
  variables: Readonly<Record<string, unknown>>,
) => Promise<Readonly<Record<string, unknown>>>;

/**
 * @description A {@link GraphqlFn} against `<url>/graphql` with an optional bearer token.
 * @public
 */
export const createGraphql = (
  url: string,
  token: string | undefined,
): GraphqlFn => {
  return async (query, variables) => {
    const response = await fetch(`${url.replace(/\/$/, '')}/graphql`, {
      body: JSON.stringify({ query, variables }),
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      method: 'POST',
    });
    const body: unknown = await response.json();

    if (!isRecord(body)) {
      throw new Error(`HTTP ${response.status}: response is not a JSON object`);
    }

    if (Array.isArray(body.errors) && body.errors.length > 0) {
      throw new Error(JSON.stringify(body.errors));
    }

    if (!isRecord(body.data)) {
      throw new Error(`HTTP ${response.status}: response has no data`);
    }

    return body.data;
  };
};

/**
 * @description A stored trajectory and the earlier segments of its plan run, oldest first.
 * @public
 */
export interface LoadedSegments {
  readonly priorSegments: readonly AtifTrajectory[];
  readonly trajectory: AtifTrajectory;
}

interface StoredTrajectory {
  readonly createdAt: string;
  readonly id: string;
  readonly planRunId: string;
  readonly trajectory: AtifTrajectory;
}

const TRAJECTORY_FIELDS = 'createdAt id planRunId trajectoryJson';
const TRAJECTORY_QUERY = `query replayTrajectory($id: ID!) { agentTrajectory(id: $id) { ${TRAJECTORY_FIELDS} } }`;
const SEGMENTS_QUERY = `query replaySegments($planRunId: ID!) { agentTrajectoriesByPlanRun(planRunId: $planRunId) { ${TRAJECTORY_FIELDS} } }`;
const DATASET_MUTATION = `mutation replayDataset($input: CreateEvalDatasetFromTrajectoriesInput!) { createEvalDatasetFromTrajectories(input: $input) { id version } }`;
const CASES_QUERY = `query replayCases($id: ID!) { evalDataset(id: $id) { cases { id sourceTrajectoryId } } }`;
const RECORD_RUN = `mutation replayRun($input: RecordEvalRunInput!) { recordEvalRun(input: $input) { id } }`;
const RECORD_TRIAL = `mutation replayTrial($input: RecordEvalTrialInput!) { recordEvalTrial(input: $input) { id } }`;
const RECORD_GRADE = `mutation replayGrade($input: RecordEvalGradeInput!) { recordEvalGrade(input: $input) { id } }`;
const FINISH_RUN = `mutation replayDone($input: UpdateEvalRunStatusInput!) { updateEvalRunStatus(input: $input) { id } }`;
const CALIBRATE = `mutation replayCalibrate($input: CalibrateJudgeForRunInput!) {
  calibrateJudgeForRun(input: $input) { calibration { catchRate falseFailRate kappa kappaCiHigh kappaCiLow n nExcluded status } }
}`;

const toStored = (value: unknown): StoredTrajectory | undefined => {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.planRunId !== 'string' ||
    typeof value.createdAt !== 'string' ||
    typeof value.trajectoryJson !== 'string'
  ) {
    return undefined;
  }

  const trajectory = parseAtifTrajectoryJson(value.trajectoryJson);

  if (trajectory === undefined) {
    return undefined;
  }

  return {
    createdAt: value.createdAt,
    id: value.id,
    planRunId: value.planRunId,
    trajectory,
  };
};

const loadStoredPlanRun = async (
  graphql: GraphqlFn,
  planRunId: string,
): Promise<readonly StoredTrajectory[]> => {
  const data = await graphql(SEGMENTS_QUERY, { planRunId });
  const list = Array.isArray(data.agentTrajectoriesByPlanRun)
    ? data.agentTrajectoriesByPlanRun
    : [];

  return list.flatMap((entry: unknown) => {
    const stored = toStored(entry);

    return stored === undefined ? [] : [stored];
  });
};

const segmentsFor = (
  target: StoredTrajectory,
  siblings: readonly StoredTrajectory[],
): LoadedSegments => {
  const prior = siblings
    .filter((stored) => {
      return stored.id !== target.id && stored.createdAt < target.createdAt;
    })
    .toSorted((left, right) => {
      return left.createdAt.localeCompare(right.createdAt);
    });

  return {
    priorSegments: prior.map((stored) => {
      return stored.trajectory;
    }),
    trajectory: target.trajectory,
  };
};

/**
 * @description Loads every trajectory of one plan run, each with the segments recorded before it,
 * keyed by trajectory id. A trajectory that is not valid ATIF is left out.
 * @public
 */
export const loadPlanRunSegments = async (
  graphql: GraphqlFn,
  planRunId: string,
): Promise<ReadonlyMap<string, LoadedSegments>> => {
  const stored = await loadStoredPlanRun(graphql, planRunId);

  return new Map(
    stored.map((target) => {
      return [target.id, segmentsFor(target, stored)];
    }),
  );
};

/**
 * @description Loads one trajectory and the segments its plan run recorded before it, or
 * `undefined` when it is missing or not valid ATIF.
 * @public
 */
export const loadSegments = async (
  graphql: GraphqlFn,
  trajectoryId: string,
): Promise<LoadedSegments | undefined> => {
  const own = await graphql(TRAJECTORY_QUERY, { id: trajectoryId });
  const target = toStored(own.agentTrajectory);

  if (target === undefined) {
    return undefined;
  }

  return segmentsFor(
    target,
    await loadStoredPlanRun(graphql, target.planRunId),
  );
};

/**
 * @description Loads every case's segments, keyed by trajectory id; cases that do not load are
 * left out.
 * @public
 */
export const loadAllSegments = async (
  graphql: GraphqlFn,
  trajectoryIds: readonly string[],
): Promise<ReadonlyMap<string, LoadedSegments>> => {
  const loaded = await Promise.all(
    trajectoryIds.map(async (trajectoryId) => {
      return {
        segments: await loadSegments(graphql, trajectoryId),
        trajectoryId,
      };
    }),
  );

  return new Map(
    loaded.flatMap((entry) => {
      return entry.segments === undefined
        ? []
        : [[entry.trajectoryId, entry.segments]];
    }),
  );
};

/**
 * @description One case of a dataset made from trajectories.
 * @public
 */
export interface TrajectoryCaseInput {
  readonly gold: Readonly<Record<string, string>>;
  readonly split: 'dev' | 'test';
  readonly trajectoryId: string;
}

/**
 * @description Input of {@link createDatasetFromTrajectories}.
 * @public
 */
export interface CreateDatasetInput {
  readonly cases: readonly TrajectoryCaseInput[];
  readonly description: string;
  readonly name: string;
  readonly repositoryId: string;
  readonly target: string;
}

/**
 * @description Stores a dataset (the next version when the name exists) and resolves with its id
 * and version.
 * @public
 */
export const createDatasetFromTrajectories = async (
  graphql: GraphqlFn,
  input: CreateDatasetInput,
): Promise<{ readonly id: string; readonly version: number }> => {
  const data = await graphql(DATASET_MUTATION, {
    input: {
      cases: input.cases.map((testCase) => {
        return {
          goldJson: JSON.stringify(testCase.gold),
          split: testCase.split,
          trajectoryId: testCase.trajectoryId,
        };
      }),
      description: input.description,
      name: input.name,
      repositoryId: input.repositoryId,
      target: input.target,
    },
  });
  const created = data.createEvalDatasetFromTrajectories;

  if (
    !isRecord(created) ||
    typeof created.id !== 'string' ||
    typeof created.version !== 'number'
  ) {
    throw new Error('createEvalDatasetFromTrajectories returned no id');
  }

  return { id: created.id, version: created.version };
};

/**
 * @description A stored dataset's case ids by source trajectory id; empty with no dataset.
 * @public
 */
export const loadCaseIds = async (
  graphql: GraphqlFn,
  datasetId: string | undefined,
): Promise<ReadonlyMap<string, string>> => {
  if (datasetId === undefined) {
    return new Map();
  }

  const data = await graphql(CASES_QUERY, { id: datasetId });
  const dataset = data.evalDataset;
  const cases =
    isRecord(dataset) && Array.isArray(dataset.cases) ? dataset.cases : [];

  return new Map(
    cases.flatMap((entry: unknown) => {
      if (
        !isRecord(entry) ||
        typeof entry.id !== 'string' ||
        typeof entry.sourceTrajectoryId !== 'string'
      ) {
        return [];
      }

      return [[entry.sourceTrajectoryId, entry.id]];
    }),
  );
};

const idOf = (value: unknown, field: string): string => {
  const record = isRecord(value) ? value[field] : undefined;
  const id = isRecord(record) ? record.id : undefined;

  if (typeof id !== 'string') {
    throw new Error(`${field} returned no id`);
  }

  return id;
};

/**
 * @description One grade to store. Judge grades carry the judge's driver and model.
 * @public
 */
export interface RecordedGrade {
  readonly errorReason: string | null;
  readonly evidence: string | null;
  readonly graderId: string;
  readonly graderKind: 'code' | 'judge';
  readonly graderVersion: string;
  readonly judgeDriver: string | null;
  readonly judgeModel: string | null;
  readonly verdict: 'error' | 'fail' | 'pass';
}

/**
 * @description One trial to store: its stored case and source trajectory, and its grades.
 * @public
 */
export interface RecordedTrial {
  readonly caseId: string;
  readonly grades: readonly RecordedGrade[];
  readonly trajectoryId: string;
}

/**
 * @description Input of {@link recordReplayRun}.
 * @public
 */
export interface RecordReplayRunInput {
  readonly datasetId: string;
  readonly driver: string;
  readonly model: string | null;
  readonly trials: readonly RecordedTrial[];
}

const recordTrial = async (
  graphql: GraphqlFn,
  runId: string,
  trial: RecordedTrial,
): Promise<void> => {
  const trialInput = {
    attempt: 1,
    caseId: trial.caseId,
    runId,
    status: 'completed',
    trajectoryId: trial.trajectoryId,
  };
  const trialId = idOf(
    await graphql(RECORD_TRIAL, { input: trialInput }),
    'recordEvalTrial',
  );

  await Promise.all(
    trial.grades.map((grade) => {
      const { evidence } = grade;
      const evidenceJson =
        evidence === null ? null : JSON.stringify({ evidence });

      return graphql(RECORD_GRADE, {
        input: {
          errorReason: grade.errorReason,
          evidenceJson,
          graderId: grade.graderId,
          graderKind: grade.graderKind,
          graderVersion: grade.graderVersion,
          judgeDriver: grade.judgeDriver,
          judgeModel: grade.judgeModel,
          trialId,
          verdict: grade.verdict,
        },
      });
    }),
  );
};

/**
 * @description Stores a replay run, its trials and grades, marks it completed, and resolves with
 * the run id. A replay launches no agent and bills nothing, so the run records `api_key`.
 * @public
 */
export const recordReplayRun = async (
  graphql: GraphqlFn,
  input: RecordReplayRunInput,
): Promise<string> => {
  const runInput = {
    authMode: 'api_key',
    datasetId: input.datasetId,
    driver: input.driver,
    k: 1,
    model: input.model,
    status: 'running',
  };
  const runId = idOf(
    await graphql(RECORD_RUN, { input: runInput }),
    'recordEvalRun',
  );

  await Promise.all(
    input.trials.map((trial) => {
      return recordTrial(graphql, runId, trial);
    }),
  );
  await graphql(FINISH_RUN, { input: { runId, status: 'completed' } });

  return runId;
};

/**
 * @description Input of {@link calibrateJudgeForRun}.
 * @public
 */
export interface CalibrateForRunInput {
  readonly graderId: string;
  readonly graderVersion: string;
  readonly heldOut: boolean;
  readonly runId: string;
  readonly split: 'dev' | 'test' | null;
}

/**
 * @description Records a judge calibration over a stored run (server-side kappa, catch rate,
 * false-fail rate and status) and resolves with what was recorded.
 * @public
 */
export const calibrateJudgeForRun = async (
  graphql: GraphqlFn,
  input: CalibrateForRunInput,
): Promise<Readonly<Record<string, unknown>>> => {
  const data = await graphql(CALIBRATE, { input });
  const result = data.calibrateJudgeForRun;
  const calibration = isRecord(result) ? result.calibration : undefined;

  if (!isRecord(calibration)) {
    throw new Error('calibrateJudgeForRun returned no calibration');
  }

  return calibration;
};
