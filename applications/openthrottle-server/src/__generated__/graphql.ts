/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never;
    };
export type ActivityByDateInput = {
  /** Single date (YYYY-MM-DD). Provide exactly one of date or daysBack. */
  date?: string | null | undefined;
  /** Last N days (1-365). Provide exactly one of date or daysBack. */
  daysBack?: number | null | undefined;
  limit?: number | null | undefined;
  offset?: number | null | undefined;
};

export type AppendPlanOutputInput = {
  /** Content of the output chunk */
  content: string;
  /** Optional iteration number for the output chunk */
  iteration?: number | null | undefined;
  /** Optional producer tag for the chunk: loop, worker, tool or validation. Omit for an untagged chunk. */
  kind?: string | null | undefined;
  /** Plan id to append output to */
  planId: string;
  /** Optional task id to attribute this output chunk to (task-scoped output). Omit for plan-scoped chunks. */
  taskId?: string | null | undefined;
};

export type AttachWorkSessionSubjectInput = {
  /** Subject plan */
  planId: string;
  /** Session to attach the subject to */
  sessionId: string;
  /** Subject task (task-level subject); omit for plan-level */
  taskId?: string | null | undefined;
};

export type ClaimPlanMessagesInput = {
  /** Plan whose pending inbox to claim. */
  planId: string;
  /** The claiming run (plan_runs.id), stamped on each delivered message. Omit only when no run row exists. */
  planRunId?: string | null | undefined;
  /** The task the agent is about to start; delivered messages and the audit chunk are attributed to it. */
  taskId?: string | null | undefined;
};

export type CreateNoteInput = {
  author?: string | null | undefined;
  content: string;
};

export type CreatePlanInput = {
  assignee?: string | null | undefined;
  author: string;
  category: string;
  description?: string | null | undefined;
  /** Optional client-chosen plan id (UUID) that makes the create idempotent. Re-sending a create with the same id and title returns the plan the first call created instead of inserting a second, so a caller whose request timed out can retry safely. A different title under an existing id is refused. */
  id?: string | null | undefined;
  /** @deprecated Free-text label, unrelated to projects and superseded by projectId. */
  project?: string | null | undefined;
  /** Optional. Project UUID (FK to projects table). Omit or pass null when plan is not linked to a project. */
  projectId?: string | null | undefined;
  /** JSON string of the plan run configuration (PlanRunConfigStorage v1). Omit to use defaults. */
  runConfigJson?: string | null | undefined;
  status?: string | null | undefined;
  summary?: string | null | undefined;
  title: string;
  /** Optional. Absolute path of the caller's workspace (typically the MCP client's cwd). Resolved SERVER-SIDE to one of the caller's own registered checkouts and recorded as the plan's default run workspace, so the Configuration tab opens pre-selected. Treated as a hint, never trusted: a path the caller does not own, an unregistered path or a relative path is ignored. Ignored entirely when runConfigJson already names a workspace, and never fails plan creation. */
  workspacePath?: string | null | undefined;
};

export type CreatePlansInput = {
  /** Plans to create atomically in one transaction. Each item carries its own author/category/title (same shape as createPlan). */
  plans: Array<CreatePlanInput>;
};

export type CreateTaskInput = {
  assignee?: string | null | undefined;
  category?: string | null | undefined;
  description?: string | null | undefined;
  /** Plan id the task belongs to */
  planId: string;
  /** @deprecated Free-text label, unrelated to projects. Set the plan's projectId instead. */
  project?: string | null | undefined;
  /**
   * Project UUID (FK to projects table). Omit or pass null when task is not linked to a project.
   * @deprecated A task's project is its plan's project; set projectId on the plan.
   */
  projectId?: string | null | undefined;
  /** JSON string of requirements array */
  requirements?: string | null | undefined;
  /** Optional. Execution order within plan. When omitted, server auto-assigns MAX+1000. */
  sortOrder?: number | null | undefined;
  status?: string | null | undefined;
  summary?: string | null | undefined;
  title: string;
  /** Optional. Coarse concurrency layer within the plan: tasks sharing a wave may be worked concurrently. Never 0; NULL (omitted) means unassigned and runs sequentially in sortOrder position. Not consumed for execution yet. */
  wave?: number | null | undefined;
};

export type CreateTasksInput = {
  /** Plan id all tasks in this batch belong to */
  planId: string;
  /** Tasks to create atomically in one transaction. sortOrder is per-item optional; omitted items append MAX+1000, MAX+2000, … in array order. */
  tasks: Array<CreateTasksItemInput>;
};

export type CreateTasksItemInput = {
  assignee?: string | null | undefined;
  category?: string | null | undefined;
  description?: string | null | undefined;
  /** @deprecated Free-text label, unrelated to projects. Set the plan's projectId instead. */
  project?: string | null | undefined;
  /**
   * Project UUID (FK to projects table). Omit or pass null when task is not linked to a project.
   * @deprecated A task's project is its plan's project; set projectId on the plan.
   */
  projectId?: string | null | undefined;
  /** JSON string of requirements array */
  requirements?: string | null | undefined;
  /** Optional. Execution order within plan. When omitted, server auto-assigns MAX+1000 stepping in array order. */
  sortOrder?: number | null | undefined;
  status?: string | null | undefined;
  summary?: string | null | undefined;
  title: string;
  /** Optional. Coarse concurrency layer within the plan: tasks sharing a wave may be worked concurrently. Never 0; NULL (omitted) means unassigned and runs sequentially in sortOrder position. Not consumed for execution yet. */
  wave?: number | null | undefined;
};

export type DeletePlanInput = {
  /** Plan id to delete */
  id: string;
};

export type DeleteProjectInput = {
  /** Project id to delete */
  id: string;
};

export type DeleteTaskInput = {
  /** Task id to delete */
  id: string;
};

export type EndWorkSessionInput = {
  /** Session to close */
  sessionId: string;
  /** Summary set at close (legibility for unpromoted sessions) */
  summary?: string | null | undefined;
};

export type LastActivityInput = {
  /** Plan ID (UUID). Returns the single most recent activity for this plan. */
  planId: string;
  /** Optional task ID to scope the last activity to that task. */
  taskId?: string | null | undefined;
};

export type ListPlanMessagesInput = {
  /** Return only these kinds. Omit for every kind. */
  kinds?: Array<PlanMessageKind> | null | undefined;
  /** Plan whose inbox to list. */
  planId: string;
  /** Return only these statuses. Omit for every status. */
  statuses?: Array<PlanMessageStatus> | null | undefined;
};

export type ListPlanOutputStreamChunksInput = {
  /** Max rows to return (default and hard cap: 1000). */
  limit?: number | null | undefined;
  /** Rows to skip (pagination offset). */
  offset?: number | null | undefined;
  /** Plan id to list chunks for */
  planId: string;
  /** Return only chunks attributed to this task id. Omit for the whole plan stream (both tagged and untagged chunks). */
  taskId?: string | null | undefined;
};

export type ListPlansByStatusInput = {
  /** Filter by author or assignee (any match). Empty means no assignee filter. */
  assignees?: Array<string | null | undefined> | null | undefined;
  /** Page size. Omitted means the list's default; out of range is rejected */
  limit?: number | null | undefined;
  /** Rows to skip, 0 or more. Omitted means 0 */
  offset?: number | null | undefined;
  /** @deprecated Free-text label, unrelated to projects and superseded by projectId. */
  project?: string | null | undefined;
  projectId?: string | null | undefined;
  /** Sort by "created" or "updated" */
  sortBy?: string | null | undefined;
  /** Sort order "asc" or "desc" */
  sortOrder?: string | null | undefined;
  /**
   * Filter by plan status. Empty or including "all" means no status filter. Values must be canonical PlanTaskStatus labels (uppercase, e.g. IN_PROGRESS).
   * @deprecated Use statusesEnum (typed PlanTaskStatus) for an introspectable, validated filter. String statuses are still accepted (case-insensitive) and merged with statusesEnum.
   */
  statuses?: Array<string | null | undefined> | null | undefined;
  /** Filter by plan status using the typed PlanTaskStatus enum (preferred over statuses). Merged with any values passed in statuses. */
  statusesEnum?: Array<PlanTaskStatus | null | undefined> | null | undefined;
  /** Filter plans whose title contains this substring (case-insensitive) */
  titleSubstring?: string | null | undefined;
};

/** What a plan inbox message is for. STEER: a correction that overrides the task description where they conflict, delivered first at the next task boundary. QUEUE: an extra requirement for the upcoming work, delivered after STEERs. FEEDBACK: post-run reflection; recorded, never delivered. */
export const PlanMessageKind = {
  Feedback: 'FEEDBACK',
  Queue: 'QUEUE',
  Steer: 'STEER',
} as const;

export type PlanMessageKind =
  (typeof PlanMessageKind)[keyof typeof PlanMessageKind];
/** Plan inbox message lifecycle. PENDING: waiting for the next task boundary. DELIVERED: claimed by a run (immutable). WITHDRAWN: retracted before delivery. RECORDED: FEEDBACK messages only. */
export const PlanMessageStatus = {
  Delivered: 'DELIVERED',
  Pending: 'PENDING',
  Recorded: 'RECORDED',
  Withdrawn: 'WITHDRAWN',
} as const;

export type PlanMessageStatus =
  (typeof PlanMessageStatus)[keyof typeof PlanMessageStatus];
export type PlanRunsByPlanIdInput = {
  /** When true, every SCHEDULED run of the plan is returned however old its row is, and limit caps only the runs that are not SCHEDULED. Rows stay newest createdAt first, so the first row is then not necessarily the newest run. Default false: limit caps every run. */
  includeAllScheduled?: boolean | null | undefined;
  /** Max plan-run audit rows to return, newest first. */
  limit?: number | null | undefined;
  /** Plan id whose run audit rows should be returned */
  planId: string;
};

/** Canonical plan/task status vocabulary (the Postgres plan_task_status enum). QUEUED and SCHEDULED are plans-only; SCHEDULED is server-written (set while a plan has a scheduled run). Sourced from the shared SSOT so the DB enum, GraphQL schema, and MCP tool contract cannot diverge. */
export const PlanTaskStatus = {
  Backlog: 'BACKLOG',
  Blocked: 'BLOCKED',
  Canceled: 'CANCELED',
  Completed: 'COMPLETED',
  InProgress: 'IN_PROGRESS',
  Pending: 'PENDING',
  Promoted: 'PROMOTED',
  Queued: 'QUEUED',
  Scheduled: 'SCHEDULED',
  Skipped: 'SKIPPED',
} as const;

export type PlanTaskStatus =
  (typeof PlanTaskStatus)[keyof typeof PlanTaskStatus];
export type PostPlanMessageInput = {
  /** GitHub username to attribute the message to. Omit to stamp it from the caller's identity. */
  author?: string | null | undefined;
  /** Message text. Must not be blank. */
  body: string;
  /** STEER or QUEUE for a live run (held PENDING for the next run when none is live); FEEDBACK for post-run reflection. */
  kind: PlanMessageKind;
  /** Plan to post the message to. */
  planId: string;
  /** Task the author was looking at, for context. It does not decide delivery. */
  taskId?: string | null | undefined;
};

export type PromoteTaskToPlanInput = {
  /** Optional idempotency key: re-submitting the same key enqueues at most one promotion job. Letters, digits, and ._:- only. */
  idempotencyKey?: string | null | undefined;
  /** Id of the task to promote into a new plan */
  taskId: string;
};

export type RecordWorkArtifactInput = {
  /** Optional human-readable note (e.g. commit message) */
  message?: string | null | undefined;
  /** JSON-serialized payload; validated server-side against the type's schema */
  payloadJson: string;
  /** Session that produced the artifact */
  sessionId: string;
  /** Artifact type: git_commit | pull_request | document | deployment | status_change */
  type: string;
};

export type RegisterPlanRunInput = {
  /** OPTIONAL git branch this run operates on. Captured on plan_runs.branch as run provenance. Omit or null → store null; non-empty strings are stored verbatim (no server-side trim/reject — enqueue remains the REQUIRED branch boundary). */
  branch?: string | null | undefined;
  /** Agent driver for this run: antigravity, claude, codex, cursor, grok, or opencode. */
  driver: string;
  /** Whether this run's owner bumps its heartbeat on a ~15s timer. Omit or null → true. Pass false for an owner with no timer — an interactive /ot-loop agent turn, where a single test run outlives the staleness cutoff. A false run is exempt from the stale sweep, always reports isStale false, and can never yield RUN_STOPPING on cancel; nothing server-side will ever settle it, so its owner must. */
  heartbeatExpected?: boolean | null | undefined;
  /** Host the run owner is on (diagnostic; cleared on settle). Null when unknown. */
  hostname?: string | null | undefined;
  /** OPTIONAL resolved agent model id for this run (e.g. claude-opus-5). Captured on plan_runs.model as run provenance. Omit or null → store null; non-empty strings are stored verbatim. Prefer null over a guess: a wrong value here is worse than a missing one, because nothing downstream can tell it is wrong. */
  model?: string | null | undefined;
  /** OS process id of the run owner (cleared on settle). Null when unknown. */
  pid?: number | null | undefined;
  /** Plan id this run executes. */
  planId: string;
  /** Worker/run identifier of the run owner (cleared on settle). Null when unknown. */
  workerId?: string | null | undefined;
};

export type RegisterPlanRunWorktreeCheckoutInput = {
  /** Absolute filesystem path of the resolved worktree for this run. */
  filesystemPath: string;
  /** Plan-run row id whose checkout_id (and branch) should be pointed at the linked worktree path. */
  planRunId: string;
};

export type RemainingTasksByPlanIdInput = {
  /** Plan id; returns tasks with status in PENDING, IN_PROGRESS, BLOCKED */
  planId: string;
};

export type ReorderPlanTasksInput = {
  /** Plan id whose tasks are being reordered */
  planId: string;
  /** Task ids in desired order; sortOrder is reassigned 1000, 2000, … atomically */
  taskIds: Array<string>;
};

export type SearchInput = {
  /** Max number of chunks to return (default 20). */
  limit?: number | null | undefined;
  /** Requested ranking: "hybrid" (default; vector and full-text merged by reciprocal rank fusion) or "semantic" (vector similarity only). The full-text fallback still applies when the embedder cannot answer. */
  mode?: string | null | undefined;
  /** Number of ranked chunks to skip before returning `limit` (default 0). Pages are slices of one ranking of at most 100 candidates, so offsets past `total` return no chunks. */
  offset?: number | null | undefined;
  /** Text query to search for. */
  query: string;
};

export type SettlePlanRunInput = {
  /** Branch head sha at PR-open. Recorded as a git_commit artifact on COMPLETED; the verifier maps it to its squash commit once the PR merges. Optional — a run that exits without opening a PR has none. */
  headSha?: string | null | undefined;
  /** Plan-run row id to settle (returned by registerPlanRun). */
  planRunId: string;
  /** Number of the PR the run opened. Recorded as a pull_request artifact on COMPLETED — it survives a rebase or amend, which the head sha does not. Optional. */
  prNumber?: number | null | undefined;
  /** Terminal status to set: COMPLETED, CANCELLED, FAILED, or USAGE_LIMITED. Normalized to uppercase. */
  status: string;
  /** When the usage limit that stopped the run lifts, as reported by the agent CLI. Recorded only when status is USAGE_LIMITED; ignored otherwise. Null when the CLI reported no reset time. */
  usageLimitResetsAt?: string | null | undefined;
  /** Raw name of the usage-limit window that stopped the run (five_hour, seven_day, ...). Recorded only when status is USAGE_LIMITED; ignored otherwise. */
  usageLimitType?: string | null | undefined;
};

export type StartWorkSessionInput = {
  /** Chat conversation id when this session is a chat thread */
  conversationId?: string | null | undefined;
  /** External correlation id (BullMQ job id, worktree+pid, agent session id) */
  externalRef?: string | null | undefined;
  /** Model identifier when an agent did the work (e.g. claude-fable-5) */
  model?: string | null | undefined;
  /** Unverified hint: the human this machine work is on behalf of (users.id) */
  onBehalfOfUserId?: string | null | undefined;
  /** plan_runs.id when this session is a plan run */
  planRunId?: string | null | undefined;
  /** Tool that produced the work: developer-app | openthrottle-mcp | MCP clientInfo.name */
  toolName: string;
  /** Tool/client version */
  toolVersion?: string | null | undefined;
};

export type TasksByPlanIdInput = {
  /** Plan id to list tasks for */
  planId: string;
};

export type UpdateNoteInput = {
  author?: string | null | undefined;
  content?: string | null | undefined;
  /** Note id to update */
  id: string;
};

export type UpdatePlanInput = {
  assignee?: string | null | undefined;
  author?: string | null | undefined;
  category?: string | null | undefined;
  description?: string | null | undefined;
  /** Plan id to update */
  id: string;
  /** JSON string of job-run lifecycle hooks ({ hooks: [...] }). Pass null to clear; omit to leave unchanged. */
  jobRunHooksJson?: string | null | undefined;
  /** @deprecated Free-text label, unrelated to projects and superseded by projectId. */
  project?: string | null | undefined;
  /** Optional. Project UUID (FK to projects table). Pass null to clear; omit to leave unchanged. */
  projectId?: string | null | undefined;
  /** JSON string of the plan run configuration (PlanRunConfigStorage v1). Pass null to reset to default v1 shell; omit to leave unchanged. */
  runConfigJson?: string | null | undefined;
  status?: string | null | undefined;
  summary?: string | null | undefined;
  title?: string | null | undefined;
};

export type UpdateTaskInput = {
  assignee?: string | null | undefined;
  category?: string | null | undefined;
  description?: string | null | undefined;
  /** Task id to update */
  id: string;
  planId?: string | null | undefined;
  /** @deprecated Free-text label, unrelated to projects. Set the plan's projectId instead. */
  project?: string | null | undefined;
  /** Optional. Project UUID. Pass null to clear; omit to leave unchanged. */
  projectId?: string | null | undefined;
  /** JSON string of requirements array */
  requirements?: string | null | undefined;
  /** Optional. Execution order within plan (gap-based insert, e.g. 1500 between 1000 and 2000). */
  sortOrder?: number | null | undefined;
  status?: string | null | undefined;
  summary?: string | null | undefined;
  title?: string | null | undefined;
  /** Optional. Coarse concurrency layer within the plan: tasks sharing a wave may be worked concurrently. Never 0; pass null to clear (unassigned); omit to leave unchanged. Not consumed for execution yet. */
  wave?: number | null | undefined;
};

export type WorkSessionsByPlanInput = {
  /** Plan id to list sessions for */
  planId: string;
};

export type NoteFragment = {
  author: string | null;
  content: string;
  createdAt: string;
  id: string;
  updatedAt: string;
};

export type PlanFragment = {
  assignee: string | null;
  author: string;
  category: string;
  completedAt: string | null;
  createdAt: string;
  description: string | null;
  id: string;
  jobRunHooksJson: string;
  project: string | null;
  projectId: string | null;
  projectSortOrder: number | null;
  repositoryId: string | null;
  runConfigJson: string;
  status: string;
  summary: string | null;
  title: string;
  updatedAt: string;
};

export type PlanWithTagsFragment = {
  assignee: string | null;
  author: string;
  category: string;
  completedAt: string | null;
  createdAt: string;
  description: string | null;
  id: string;
  jobRunHooksJson: string;
  project: string | null;
  projectId: string | null;
  projectSortOrder: number | null;
  repositoryId: string | null;
  runConfigJson: string;
  status: string;
  summary: string | null;
  title: string;
  updatedAt: string;
  tags: Array<{ dimension: string; source: string; tag: string }>;
};

export type TaskFragment = {
  assignee: string | null;
  category: string | null;
  completedAt: string | null;
  createdAt: string;
  description: string | null;
  hookRole: string | null;
  hookScope: string | null;
  hookSource: string | null;
  id: string;
  parentTaskId: string | null;
  planId: string;
  project: string | null;
  projectId: string | null;
  requirementsJson: string;
  skillSlug: string | null;
  sortOrder: number;
  status: string;
  summary: string | null;
  title: string;
  updatedAt: string;
  wave: number | null;
};

export type PlanRunFragment = {
  branch: string | null;
  bullmqJobId: string | null;
  cancelRequestedAt: string | null;
  createdAt: string;
  driver: string;
  heartbeatExpected: boolean;
  id: string;
  isStale: boolean;
  lastHeartbeatAt: string | null;
  model: string | null;
  planId: string;
  queueName: string;
  resumeOfRunId: string | null;
  runKind: string;
  settledReason: string | null;
  status: string;
  updatedAt: string;
  usageLimitResetsAt: string | null;
  usageLimitType: string | null;
};

export type DetachedPlanRunFragment = {
  hostname: string | null;
  pid: number | null;
  workerId: string | null;
  branch: string | null;
  bullmqJobId: string | null;
  cancelRequestedAt: string | null;
  createdAt: string;
  driver: string;
  heartbeatExpected: boolean;
  id: string;
  isStale: boolean;
  lastHeartbeatAt: string | null;
  model: string | null;
  planId: string;
  queueName: string;
  resumeOfRunId: string | null;
  runKind: string;
  settledReason: string | null;
  status: string;
  updatedAt: string;
  usageLimitResetsAt: string | null;
  usageLimitType: string | null;
};

export type PlanRunWithCheckoutFragment = {
  branch: string | null;
  bullmqJobId: string | null;
  cancelRequestedAt: string | null;
  createdAt: string;
  driver: string;
  heartbeatExpected: boolean;
  id: string;
  isStale: boolean;
  lastHeartbeatAt: string | null;
  model: string | null;
  planId: string;
  queueName: string;
  resumeOfRunId: string | null;
  runKind: string;
  settledReason: string | null;
  status: string;
  updatedAt: string;
  usageLimitResetsAt: string | null;
  usageLimitType: string | null;
  checkout: {
    displayName: string;
    filesystemPath: string;
    kind: string;
  } | null;
};

export type PlanOutputStreamChunkFragment = {
  content: string;
  createdAt: string;
  id: string;
  iteration: number | null;
  planId: string;
  taskId: string | null;
};

export type PromoteTaskToPlanResultFragment = {
  error: string | null;
  jobId: string | null;
  success: boolean;
};

export type ActivityByDateFragment = {
  hasNext: boolean;
  totalCount: number;
  commits: Array<{
    createdAt: string;
    id: string;
    message: string | null;
    planId: string;
    planTitle: string;
    repo: string;
    sha: string;
    taskId: string | null;
    taskTitle: string | null;
  }>;
  outputChunks: Array<{
    content: string;
    createdAt: string;
    id: string;
    iteration: number | null;
    planId: string;
    planTitle: string;
    taskId: string | null;
  }>;
  tasksUpdated: Array<{
    id: string;
    planId: string;
    planTitle: string;
    status: string;
    title: string;
    updatedAt: string;
  }>;
};

export type LastActivityFragment = {
  at: string;
  kind: string;
  planId: string;
  summary: string;
  taskId: string | null;
  commit: { message: string | null; repo: string; sha: string } | null;
  outputChunk: {
    content: string;
    iteration: number | null;
    taskId: string | null;
  } | null;
  taskUpdate: { status: string; taskId: string; taskTitle: string } | null;
};

export type SearchChunkFragment = {
  content: string;
  fusedScore: number | null;
  id: string;
  planId: string | null;
  planTitle: string | null;
  similarity: number;
  source: string;
  sourcePath: string | null;
  sourceRepo: string | null;
  sourceSha: string | null;
  taskId: string | null;
  taskTitle: string | null;
};

export type ListPlanSourceFragment = { id: string; title: string };

export type ListSourceInfoFragment = { description: string; name: string };

export type CreateNoteMutationVariables = Exact<{
  input: CreateNoteInput;
}>;

export type CreateNoteMutation = {
  createNote: {
    author: string | null;
    content: string;
    createdAt: string;
    id: string;
    updatedAt: string;
  };
};

export type DeleteNoteMutationVariables = Exact<{
  id: string;
}>;

export type DeleteNoteMutation = { deleteNote: boolean };

export type UpdateNoteMutationVariables = Exact<{
  input: UpdateNoteInput;
}>;

export type UpdateNoteMutation = {
  updateNote: {
    author: string | null;
    content: string;
    createdAt: string;
    id: string;
    updatedAt: string;
  } | null;
};

export type CreatePlanMutationVariables = Exact<{
  input: CreatePlanInput;
}>;

export type CreatePlanMutation = {
  createPlan: {
    assignee: string | null;
    author: string;
    category: string;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    id: string;
    jobRunHooksJson: string;
    project: string | null;
    projectId: string | null;
    projectSortOrder: number | null;
    repositoryId: string | null;
    runConfigJson: string;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
  };
};

export type UpdatePlanMutationVariables = Exact<{
  input: UpdatePlanInput;
}>;

export type UpdatePlanMutation = {
  updatePlan: {
    assignee: string | null;
    author: string;
    category: string;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    id: string;
    jobRunHooksJson: string;
    project: string | null;
    projectId: string | null;
    projectSortOrder: number | null;
    repositoryId: string | null;
    runConfigJson: string;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
  } | null;
};

export type DeletePlanMutationVariables = Exact<{
  input: DeletePlanInput;
}>;

export type DeletePlanMutation = { deletePlan: boolean };

export type CreateTaskMutationVariables = Exact<{
  input: CreateTaskInput;
}>;

export type CreateTaskMutation = {
  createTask: {
    assignee: string | null;
    category: string | null;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    hookRole: string | null;
    hookScope: string | null;
    hookSource: string | null;
    id: string;
    parentTaskId: string | null;
    planId: string;
    project: string | null;
    projectId: string | null;
    requirementsJson: string;
    skillSlug: string | null;
    sortOrder: number;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    wave: number | null;
  };
};

export type CreateTasksMutationVariables = Exact<{
  input: CreateTasksInput;
}>;

export type CreateTasksMutation = {
  createTasks: {
    totalCount: number;
    tasks: Array<{
      assignee: string | null;
      category: string | null;
      completedAt: string | null;
      createdAt: string;
      description: string | null;
      hookRole: string | null;
      hookScope: string | null;
      hookSource: string | null;
      id: string;
      parentTaskId: string | null;
      planId: string;
      project: string | null;
      projectId: string | null;
      requirementsJson: string;
      skillSlug: string | null;
      sortOrder: number;
      status: string;
      summary: string | null;
      title: string;
      updatedAt: string;
      wave: number | null;
    }>;
  };
};

export type CreatePlansMutationVariables = Exact<{
  input: CreatePlansInput;
}>;

export type CreatePlansMutation = {
  createPlans: {
    totalCount: number;
    plans: Array<{
      assignee: string | null;
      author: string;
      category: string;
      completedAt: string | null;
      createdAt: string;
      description: string | null;
      id: string;
      jobRunHooksJson: string;
      project: string | null;
      projectId: string | null;
      projectSortOrder: number | null;
      repositoryId: string | null;
      runConfigJson: string;
      status: string;
      summary: string | null;
      title: string;
      updatedAt: string;
    }>;
  };
};

export type UpdateTaskMutationVariables = Exact<{
  input: UpdateTaskInput;
}>;

export type UpdateTaskMutation = {
  updateTask: {
    assignee: string | null;
    category: string | null;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    hookRole: string | null;
    hookScope: string | null;
    hookSource: string | null;
    id: string;
    parentTaskId: string | null;
    planId: string;
    project: string | null;
    projectId: string | null;
    requirementsJson: string;
    skillSlug: string | null;
    sortOrder: number;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    wave: number | null;
  } | null;
};

export type DeleteTaskMutationVariables = Exact<{
  input: DeleteTaskInput;
}>;

export type DeleteTaskMutation = { deleteTask: boolean };

export type PromoteTaskToPlanMutationVariables = Exact<{
  input: PromoteTaskToPlanInput;
}>;

export type PromoteTaskToPlanMutation = {
  promoteTaskToPlan: {
    error: string | null;
    jobId: string | null;
    success: boolean;
  };
};

export type ReorderPlanTasksMutationVariables = Exact<{
  input: ReorderPlanTasksInput;
}>;

export type ReorderPlanTasksMutation = {
  reorderPlanTasks: Array<{
    assignee: string | null;
    category: string | null;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    hookRole: string | null;
    hookScope: string | null;
    hookSource: string | null;
    id: string;
    parentTaskId: string | null;
    planId: string;
    project: string | null;
    projectId: string | null;
    requirementsJson: string;
    skillSlug: string | null;
    sortOrder: number;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    wave: number | null;
  }>;
};

export type AppendPlanOutputMutationVariables = Exact<{
  input: AppendPlanOutputInput;
}>;

export type AppendPlanOutputMutation = {
  appendPlanOutput: {
    content: string;
    createdAt: string;
    id: string;
    iteration: number | null;
    planId: string;
    taskId: string | null;
  };
};

export type RegisterPlanRunMutationVariables = Exact<{
  input: RegisterPlanRunInput;
}>;

export type RegisterPlanRunMutation = {
  registerPlanRun: {
    hostname: string | null;
    pid: number | null;
    workerId: string | null;
    branch: string | null;
    bullmqJobId: string | null;
    cancelRequestedAt: string | null;
    createdAt: string;
    driver: string;
    heartbeatExpected: boolean;
    id: string;
    isStale: boolean;
    lastHeartbeatAt: string | null;
    model: string | null;
    planId: string;
    queueName: string;
    resumeOfRunId: string | null;
    runKind: string;
    settledReason: string | null;
    status: string;
    updatedAt: string;
    usageLimitResetsAt: string | null;
    usageLimitType: string | null;
  };
};

export type SettlePlanRunMutationVariables = Exact<{
  input: SettlePlanRunInput;
}>;

export type SettlePlanRunMutation = {
  settlePlanRun: {
    hostname: string | null;
    pid: number | null;
    workerId: string | null;
    branch: string | null;
    bullmqJobId: string | null;
    cancelRequestedAt: string | null;
    createdAt: string;
    driver: string;
    heartbeatExpected: boolean;
    id: string;
    isStale: boolean;
    lastHeartbeatAt: string | null;
    model: string | null;
    planId: string;
    queueName: string;
    resumeOfRunId: string | null;
    runKind: string;
    settledReason: string | null;
    status: string;
    updatedAt: string;
    usageLimitResetsAt: string | null;
    usageLimitType: string | null;
  } | null;
};

export type RegisterPlanRunWorktreeCheckoutMutationVariables = Exact<{
  input: RegisterPlanRunWorktreeCheckoutInput;
}>;

export type RegisterPlanRunWorktreeCheckoutMutation = {
  registerPlanRunWorktreeCheckout: {
    branch: string | null;
    bullmqJobId: string | null;
    cancelRequestedAt: string | null;
    createdAt: string;
    driver: string;
    heartbeatExpected: boolean;
    id: string;
    isStale: boolean;
    lastHeartbeatAt: string | null;
    model: string | null;
    planId: string;
    queueName: string;
    resumeOfRunId: string | null;
    runKind: string;
    settledReason: string | null;
    status: string;
    updatedAt: string;
    usageLimitResetsAt: string | null;
    usageLimitType: string | null;
    checkout: {
      displayName: string;
      filesystemPath: string;
      kind: string;
    } | null;
  } | null;
};

export type DeleteProjectMutationVariables = Exact<{
  input: DeleteProjectInput;
}>;

export type DeleteProjectMutation = { deleteProject: boolean };

export type PlanMessageFieldsFragment = {
  author: string;
  body: string;
  createdAt: string;
  deliveredAt: string | null;
  deliveredToTaskId: string | null;
  id: string;
  kind: PlanMessageKind;
  planId: string;
  planRunId: string | null;
  status: PlanMessageStatus;
  taskId: string | null;
  updatedAt: string;
};

export type ClaimPlanMessagesResultFragment = {
  auditChunk: {
    content: string;
    createdAt: string;
    id: string;
    planId: string;
    taskId: string | null;
  } | null;
  messages: Array<{
    author: string;
    body: string;
    createdAt: string;
    deliveredAt: string | null;
    deliveredToTaskId: string | null;
    id: string;
    kind: PlanMessageKind;
    planId: string;
    planRunId: string | null;
    status: PlanMessageStatus;
    taskId: string | null;
    updatedAt: string;
  }>;
};

export type PostPlanMessageMutationVariables = Exact<{
  input: PostPlanMessageInput;
}>;

export type PostPlanMessageMutation = {
  postPlanMessage: {
    author: string;
    body: string;
    createdAt: string;
    deliveredAt: string | null;
    deliveredToTaskId: string | null;
    id: string;
    kind: PlanMessageKind;
    planId: string;
    planRunId: string | null;
    status: PlanMessageStatus;
    taskId: string | null;
    updatedAt: string;
  };
};

export type ClaimPlanMessagesMutationVariables = Exact<{
  input: ClaimPlanMessagesInput;
}>;

export type ClaimPlanMessagesMutation = {
  claimPlanMessages: {
    auditChunk: {
      content: string;
      createdAt: string;
      id: string;
      planId: string;
      taskId: string | null;
    } | null;
    messages: Array<{
      author: string;
      body: string;
      createdAt: string;
      deliveredAt: string | null;
      deliveredToTaskId: string | null;
      id: string;
      kind: PlanMessageKind;
      planId: string;
      planRunId: string | null;
      status: PlanMessageStatus;
      taskId: string | null;
      updatedAt: string;
    }>;
  };
};

export type GetNoteQueryVariables = Exact<{
  id: string;
}>;

export type GetNoteQuery = {
  note: {
    author: string | null;
    content: string;
    createdAt: string;
    id: string;
    updatedAt: string;
  } | null;
};

export type GetNotesQueryVariables = Exact<{ [key: string]: never }>;

export type GetNotesQuery = {
  notes: Array<{
    author: string | null;
    content: string;
    createdAt: string;
    id: string;
    updatedAt: string;
  }>;
};

export type GetPlanQueryVariables = Exact<{
  id: string;
}>;

export type GetPlanQuery = {
  plan: {
    assignee: string | null;
    author: string;
    category: string;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    id: string;
    jobRunHooksJson: string;
    project: string | null;
    projectId: string | null;
    projectSortOrder: number | null;
    repositoryId: string | null;
    runConfigJson: string;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    tags: Array<{ dimension: string; source: string; tag: string }>;
  } | null;
};

export type ListPlansByStatusQueryVariables = Exact<{
  input: ListPlansByStatusInput;
}>;

export type ListPlansByStatusQuery = {
  listPlansByStatus: {
    totalCount: number;
    items: Array<{
      assignee: string | null;
      author: string;
      category: string;
      completedAt: string | null;
      createdAt: string;
      description: string | null;
      id: string;
      jobRunHooksJson: string;
      project: string | null;
      projectId: string | null;
      projectSortOrder: number | null;
      repositoryId: string | null;
      runConfigJson: string;
      status: string;
      summary: string | null;
      title: string;
      updatedAt: string;
      tags: Array<{ dimension: string; source: string; tag: string }>;
    }>;
  };
};

export type GetTaskQueryVariables = Exact<{
  id: string;
}>;

export type GetTaskQuery = {
  task: {
    assignee: string | null;
    category: string | null;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    hookRole: string | null;
    hookScope: string | null;
    hookSource: string | null;
    id: string;
    parentTaskId: string | null;
    planId: string;
    project: string | null;
    projectId: string | null;
    requirementsJson: string;
    skillSlug: string | null;
    sortOrder: number;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    wave: number | null;
  } | null;
};

export type GetTasksByPlanIdQueryVariables = Exact<{
  input: TasksByPlanIdInput;
}>;

export type GetTasksByPlanIdQuery = {
  tasksByPlanId: Array<{
    assignee: string | null;
    category: string | null;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    hookRole: string | null;
    hookScope: string | null;
    hookSource: string | null;
    id: string;
    parentTaskId: string | null;
    planId: string;
    project: string | null;
    projectId: string | null;
    requirementsJson: string;
    skillSlug: string | null;
    sortOrder: number;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    wave: number | null;
  }>;
};

export type GetRemainingTasksByPlanIdQueryVariables = Exact<{
  input: RemainingTasksByPlanIdInput;
}>;

export type GetRemainingTasksByPlanIdQuery = {
  remainingTasksByPlanId: Array<{
    assignee: string | null;
    category: string | null;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    hookRole: string | null;
    hookScope: string | null;
    hookSource: string | null;
    id: string;
    parentTaskId: string | null;
    planId: string;
    project: string | null;
    projectId: string | null;
    requirementsJson: string;
    skillSlug: string | null;
    sortOrder: number;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    wave: number | null;
  }>;
};

export type GetTasksQueryVariables = Exact<{
  limit?: number | null | undefined;
}>;

export type GetTasksQuery = {
  tasks: Array<{
    assignee: string | null;
    category: string | null;
    completedAt: string | null;
    createdAt: string;
    description: string | null;
    hookRole: string | null;
    hookScope: string | null;
    hookSource: string | null;
    id: string;
    parentTaskId: string | null;
    planId: string;
    project: string | null;
    projectId: string | null;
    requirementsJson: string;
    skillSlug: string | null;
    sortOrder: number;
    status: string;
    summary: string | null;
    title: string;
    updatedAt: string;
    wave: number | null;
  }>;
};

export type GetActivityByDateQueryVariables = Exact<{
  input: ActivityByDateInput;
}>;

export type GetActivityByDateQuery = {
  activityByDate: {
    hasNext: boolean;
    totalCount: number;
    commits: Array<{
      createdAt: string;
      id: string;
      message: string | null;
      planId: string;
      planTitle: string;
      repo: string;
      sha: string;
      taskId: string | null;
      taskTitle: string | null;
    }>;
    outputChunks: Array<{
      content: string;
      createdAt: string;
      id: string;
      iteration: number | null;
      planId: string;
      planTitle: string;
      taskId: string | null;
    }>;
    tasksUpdated: Array<{
      id: string;
      planId: string;
      planTitle: string;
      status: string;
      title: string;
      updatedAt: string;
    }>;
  };
};

export type GetLastActivityQueryVariables = Exact<{
  input: LastActivityInput;
}>;

export type GetLastActivityQuery = {
  lastActivity: {
    at: string;
    kind: string;
    planId: string;
    summary: string;
    taskId: string | null;
    commit: { message: string | null; repo: string; sha: string } | null;
    outputChunk: {
      content: string;
      iteration: number | null;
      taskId: string | null;
    } | null;
    taskUpdate: { status: string; taskId: string; taskTitle: string } | null;
  } | null;
};

export type GetPlanOutputStreamChunksQueryVariables = Exact<{
  input: ListPlanOutputStreamChunksInput;
}>;

export type GetPlanOutputStreamChunksQuery = {
  planOutputStreamChunks: Array<{
    content: string;
    createdAt: string;
    id: string;
    iteration: number | null;
    planId: string;
    taskId: string | null;
  }>;
};

export type SearchQueryVariables = Exact<{
  input: SearchInput;
}>;

export type SearchQuery = {
  search: {
    mode: string;
    reason: string | null;
    chunks: Array<{
      content: string;
      fusedScore: number | null;
      id: string;
      planId: string | null;
      planTitle: string | null;
      similarity: number;
      source: string;
      sourcePath: string | null;
      sourceRepo: string | null;
      sourceSha: string | null;
      taskId: string | null;
      taskTitle: string | null;
    }>;
  };
};

export type GetDocumentQueryVariables = Exact<{
  id: string;
}>;

export type GetDocumentQuery = {
  getDocument: {
    content: string;
    fusedScore: number | null;
    id: string;
    planId: string | null;
    planTitle: string | null;
    similarity: number;
    source: string;
    sourcePath: string | null;
    sourceRepo: string | null;
    sourceSha: string | null;
    taskId: string | null;
    taskTitle: string | null;
  } | null;
};

export type ListSourcesQueryVariables = Exact<{ [key: string]: never }>;

export type ListSourcesQuery = {
  listSources: {
    plans: Array<{ id: string; title: string }>;
    sources: Array<{ description: string; name: string }>;
  };
};

export type GetPlanRunsQueryVariables = Exact<{
  input: PlanRunsByPlanIdInput;
}>;

export type GetPlanRunsQuery = {
  planRunsByPlanId: Array<{
    branch: string | null;
    bullmqJobId: string | null;
    cancelRequestedAt: string | null;
    createdAt: string;
    driver: string;
    heartbeatExpected: boolean;
    id: string;
    isStale: boolean;
    lastHeartbeatAt: string | null;
    model: string | null;
    planId: string;
    queueName: string;
    resumeOfRunId: string | null;
    runKind: string;
    settledReason: string | null;
    status: string;
    updatedAt: string;
    usageLimitResetsAt: string | null;
    usageLimitType: string | null;
    checkout: {
      displayName: string;
      filesystemPath: string;
      kind: string;
    } | null;
  }>;
};

export type DeliveredPlanMessagesQueryVariables = Exact<{
  input: ListPlanMessagesInput;
}>;

export type DeliveredPlanMessagesQuery = {
  planMessages: Array<{ body: string; id: string; planRunId: string | null }>;
};

export type WorkSessionFragment = {
  actorServiceAccountId: string | null;
  actorUserId: string | null;
  closedBy: string | null;
  endedAt: string | null;
  externalRef: string | null;
  id: string;
  model: string | null;
  onBehalfOfUserId: string | null;
  onBehalfOfVerified: boolean;
  planRunId: string | null;
  startedAt: string;
  summary: string | null;
  toolName: string;
  toolVersion: string | null;
};

export type WorkSessionsFragment = {
  totalCount: number;
  sessions: Array<{
    actorServiceAccountId: string | null;
    actorUserId: string | null;
    closedBy: string | null;
    endedAt: string | null;
    externalRef: string | null;
    id: string;
    model: string | null;
    onBehalfOfUserId: string | null;
    onBehalfOfVerified: boolean;
    planRunId: string | null;
    startedAt: string;
    summary: string | null;
    toolName: string;
    toolVersion: string | null;
  }>;
};

export type RecordedWorkArtifactFragment = {
  externalKey: string;
  id: string;
  lifecycle: string | null;
  sessionId: string;
  type: string;
  verification: string;
};

export type WorkSessionSubjectFragment = {
  id: string;
  planId: string;
  sessionId: string;
  taskId: string | null;
};

export type EndedWorkSessionFragment = {
  closedBy: string | null;
  endedAt: string | null;
  id: string;
};

export type StartWorkSessionMutationVariables = Exact<{
  input: StartWorkSessionInput;
}>;

export type StartWorkSessionMutation = {
  startWorkSession: {
    id: string;
    onBehalfOfUserId: string | null;
    onBehalfOfVerified: boolean;
    toolName: string;
  };
};

export type RecordWorkArtifactMutationVariables = Exact<{
  input: RecordWorkArtifactInput;
}>;

export type RecordWorkArtifactMutation = {
  recordWorkArtifact: {
    externalKey: string;
    id: string;
    lifecycle: string | null;
    sessionId: string;
    type: string;
    verification: string;
  };
};

export type AttachWorkSessionSubjectMutationVariables = Exact<{
  input: AttachWorkSessionSubjectInput;
}>;

export type AttachWorkSessionSubjectMutation = {
  attachWorkSessionSubject: {
    id: string;
    planId: string;
    sessionId: string;
    taskId: string | null;
  };
};

export type EndWorkSessionMutationVariables = Exact<{
  input: EndWorkSessionInput;
}>;

export type EndWorkSessionMutation = {
  endWorkSession: {
    closedBy: string | null;
    endedAt: string | null;
    id: string;
  } | null;
};

export type WorkSessionsByPlanQueryVariables = Exact<{
  input: WorkSessionsByPlanInput;
}>;

export type WorkSessionsByPlanQuery = {
  workSessionsByPlan: {
    totalCount: number;
    sessions: Array<{
      actorServiceAccountId: string | null;
      actorUserId: string | null;
      closedBy: string | null;
      endedAt: string | null;
      externalRef: string | null;
      id: string;
      model: string | null;
      onBehalfOfUserId: string | null;
      onBehalfOfVerified: boolean;
      planRunId: string | null;
      startedAt: string;
      summary: string | null;
      toolName: string;
      toolVersion: string | null;
    }>;
  };
};

export const NoteFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Note' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'NoteObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<NoteFragment, unknown>;
export const PlanFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Plan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobRunHooksJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'repositoryId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runConfigJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PlanFragment, unknown>;
export const PlanWithTagsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanWithTags' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'Plan' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'dimension' } },
                { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Plan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobRunHooksJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'repositoryId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runConfigJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PlanWithTagsFragment, unknown>;
export const TaskFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TaskFragment, unknown>;
export const PlanRunFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branch' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bullmqJobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cancelRequestedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heartbeatExpected' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isStale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastHeartbeatAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resumeOfRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'settledReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'usageLimitResetsAt' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'usageLimitType' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PlanRunFragment, unknown>;
export const DetachedPlanRunFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DetachedPlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'hostname' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pid' } },
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlanRun' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workerId' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branch' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bullmqJobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cancelRequestedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heartbeatExpected' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isStale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastHeartbeatAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resumeOfRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'settledReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'usageLimitResetsAt' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'usageLimitType' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DetachedPlanRunFragment, unknown>;
export const PlanRunWithCheckoutFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRunWithCheckout' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'checkout' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'filesystemPath' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
              ],
            },
          },
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlanRun' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branch' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bullmqJobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cancelRequestedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heartbeatExpected' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isStale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastHeartbeatAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resumeOfRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'settledReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'usageLimitResetsAt' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'usageLimitType' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PlanRunWithCheckoutFragment, unknown>;
export const PlanOutputStreamChunkFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanOutputStreamChunk' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanOutputStreamChunkObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'iteration' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PlanOutputStreamChunkFragment, unknown>;
export const PromoteTaskToPlanResultFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PromoteTaskToPlanResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PromoteTaskToPlanResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'error' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'success' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PromoteTaskToPlanResultFragment, unknown>;
export const ActivityByDateFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ActivityByDate' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ActivityByDateResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'commits' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
                { kind: 'Field', name: { kind: 'Name', value: 'repo' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sha' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskTitle' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'hasNext' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'outputChunks' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'content' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'iteration' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tasksUpdated' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ActivityByDateFragment, unknown>;
export const LastActivityFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'LastActivity' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'LastActivityResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'at' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'commit' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'repo' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sha' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'outputChunk' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'content' } },
                { kind: 'Field', name: { kind: 'Name', value: 'iteration' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'taskUpdate' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskTitle' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LastActivityFragment, unknown>;
export const SearchChunkFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SearchChunk' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SearchChunk' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'fusedScore' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'similarity' } },
          { kind: 'Field', name: { kind: 'Name', value: 'source' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourcePath' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourceRepo' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourceSha' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskTitle' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SearchChunkFragment, unknown>;
export const ListPlanSourceFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ListPlanSource' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ListPlanSourceObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ListPlanSourceFragment, unknown>;
export const ListSourceInfoFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ListSourceInfo' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ListSourceInfoObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ListSourceInfoFragment, unknown>;
export const PlanMessageFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanMessageFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanMessageObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'body' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredToTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PlanMessageFieldsFragment, unknown>;
export const ClaimPlanMessagesResultFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ClaimPlanMessagesResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ClaimPlanMessagesResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'auditChunk' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'content' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'messages' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanMessageFields' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanMessageFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanMessageObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'body' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredToTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ClaimPlanMessagesResultFragment, unknown>;
export const WorkSessionFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'WorkSession' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'actorServiceAccountId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'actorUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'closedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'externalRef' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'onBehalfOfUserId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onBehalfOfVerified' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolVersion' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<WorkSessionFragment, unknown>;
export const WorkSessionsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'WorkSessions' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionListResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'sessions' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'WorkSession' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'WorkSession' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'actorServiceAccountId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'actorUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'closedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'externalRef' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'onBehalfOfUserId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onBehalfOfVerified' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolVersion' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<WorkSessionsFragment, unknown>;
export const RecordedWorkArtifactFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'RecordedWorkArtifact' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkArtifactObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'externalKey' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lifecycle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sessionId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verification' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RecordedWorkArtifactFragment, unknown>;
export const WorkSessionSubjectFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'WorkSessionSubject' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionSubjectObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sessionId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<WorkSessionSubjectFragment, unknown>;
export const EndedWorkSessionFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'EndedWorkSession' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'closedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<EndedWorkSessionFragment, unknown>;
export const CreateNoteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'createNote' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'CreateNoteInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createNote' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Note' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Note' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'NoteObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateNoteMutation, CreateNoteMutationVariables>;
export const DeleteNoteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'deleteNote' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'id' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deleteNote' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'id' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'id' },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeleteNoteMutation, DeleteNoteMutationVariables>;
export const UpdateNoteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'updateNote' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'UpdateNoteInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateNote' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Note' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Note' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'NoteObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateNoteMutation, UpdateNoteMutationVariables>;
export const CreatePlanDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'createPlan' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'CreatePlanInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createPlan' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Plan' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Plan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobRunHooksJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'repositoryId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runConfigJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreatePlanMutation, CreatePlanMutationVariables>;
export const UpdatePlanDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'updatePlan' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'UpdatePlanInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updatePlan' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Plan' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Plan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobRunHooksJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'repositoryId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runConfigJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdatePlanMutation, UpdatePlanMutationVariables>;
export const DeletePlanDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'deletePlan' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'DeletePlanInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deletePlan' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeletePlanMutation, DeletePlanMutationVariables>;
export const CreateTaskDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'createTask' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'CreateTaskInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createTask' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Task' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateTaskMutation, CreateTaskMutationVariables>;
export const CreateTasksDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'createTasks' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'CreateTasksInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createTasks' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'tasks' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'Task' },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateTasksMutation, CreateTasksMutationVariables>;
export const CreatePlansDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'createPlans' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'CreatePlansInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createPlans' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'plans' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'Plan' },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Plan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobRunHooksJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'repositoryId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runConfigJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreatePlansMutation, CreatePlansMutationVariables>;
export const UpdateTaskDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'updateTask' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'UpdateTaskInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateTask' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Task' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateTaskMutation, UpdateTaskMutationVariables>;
export const DeleteTaskDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'deleteTask' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'DeleteTaskInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deleteTask' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<DeleteTaskMutation, DeleteTaskMutationVariables>;
export const PromoteTaskToPlanDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'promoteTaskToPlan' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'PromoteTaskToPlanInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'promoteTaskToPlan' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PromoteTaskToPlanResult' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PromoteTaskToPlanResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PromoteTaskToPlanResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'error' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'success' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PromoteTaskToPlanMutation,
  PromoteTaskToPlanMutationVariables
>;
export const ReorderPlanTasksDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'reorderPlanTasks' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ReorderPlanTasksInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reorderPlanTasks' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Task' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ReorderPlanTasksMutation,
  ReorderPlanTasksMutationVariables
>;
export const AppendPlanOutputDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'appendPlanOutput' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'AppendPlanOutputInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'appendPlanOutput' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanOutputStreamChunk' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanOutputStreamChunk' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanOutputStreamChunkObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'iteration' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AppendPlanOutputMutation,
  AppendPlanOutputMutationVariables
>;
export const RegisterPlanRunDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'registerPlanRun' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'RegisterPlanRunInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'registerPlanRun' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'DetachedPlanRun' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branch' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bullmqJobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cancelRequestedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heartbeatExpected' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isStale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastHeartbeatAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resumeOfRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'settledReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'usageLimitResetsAt' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'usageLimitType' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DetachedPlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'hostname' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pid' } },
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlanRun' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workerId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RegisterPlanRunMutation,
  RegisterPlanRunMutationVariables
>;
export const SettlePlanRunDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'settlePlanRun' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'SettlePlanRunInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'settlePlanRun' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'DetachedPlanRun' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branch' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bullmqJobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cancelRequestedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heartbeatExpected' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isStale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastHeartbeatAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resumeOfRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'settledReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'usageLimitResetsAt' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'usageLimitType' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'DetachedPlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'hostname' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pid' } },
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlanRun' } },
          { kind: 'Field', name: { kind: 'Name', value: 'workerId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SettlePlanRunMutation,
  SettlePlanRunMutationVariables
>;
export const RegisterPlanRunWorktreeCheckoutDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'registerPlanRunWorktreeCheckout' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: {
                kind: 'Name',
                value: 'RegisterPlanRunWorktreeCheckoutInput',
              },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'registerPlanRunWorktreeCheckout' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanRunWithCheckout' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branch' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bullmqJobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cancelRequestedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heartbeatExpected' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isStale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastHeartbeatAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resumeOfRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'settledReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'usageLimitResetsAt' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'usageLimitType' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRunWithCheckout' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'checkout' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'filesystemPath' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
              ],
            },
          },
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlanRun' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RegisterPlanRunWorktreeCheckoutMutation,
  RegisterPlanRunWorktreeCheckoutMutationVariables
>;
export const DeleteProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'deleteProject' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'DeleteProjectInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deleteProject' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteProjectMutation,
  DeleteProjectMutationVariables
>;
export const PostPlanMessageDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'PostPlanMessage' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'PostPlanMessageInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'postPlanMessage' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanMessageFields' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanMessageFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanMessageObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'body' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredToTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PostPlanMessageMutation,
  PostPlanMessageMutationVariables
>;
export const ClaimPlanMessagesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ClaimPlanMessages' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ClaimPlanMessagesInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'claimPlanMessages' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'ClaimPlanMessagesResult' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanMessageFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanMessageObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'body' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'deliveredToTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ClaimPlanMessagesResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ClaimPlanMessagesResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'auditChunk' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'content' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'messages' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanMessageFields' },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ClaimPlanMessagesMutation,
  ClaimPlanMessagesMutationVariables
>;
export const GetNoteDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getNote' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'id' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'note' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'id' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'id' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Note' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Note' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'NoteObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetNoteQuery, GetNoteQueryVariables>;
export const GetNotesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getNotes' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'notes' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Note' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Note' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'NoteObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetNotesQuery, GetNotesQueryVariables>;
export const GetPlanDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getPlan' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'id' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'plan' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'id' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'id' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanWithTags' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Plan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobRunHooksJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'repositoryId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runConfigJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanWithTags' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'Plan' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'dimension' } },
                { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetPlanQuery, GetPlanQueryVariables>;
export const ListPlansByStatusDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'listPlansByStatus' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ListPlansByStatusInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'listPlansByStatus' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'items' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'PlanWithTags' },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Plan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'author' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'jobRunHooksJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'repositoryId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runConfigJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanWithTags' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'Plan' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'dimension' } },
                { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ListPlansByStatusQuery,
  ListPlansByStatusQueryVariables
>;
export const GetTaskDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getTask' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'id' } },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'task' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'id' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'id' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Task' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetTaskQuery, GetTaskQueryVariables>;
export const GetTasksByPlanIdDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getTasksByPlanId' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'TasksByPlanIdInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tasksByPlanId' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Task' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetTasksByPlanIdQuery,
  GetTasksByPlanIdQueryVariables
>;
export const GetRemainingTasksByPlanIdDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getRemainingTasksByPlanId' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'RemainingTasksByPlanIdInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'remainingTasksByPlanId' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Task' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetRemainingTasksByPlanIdQuery,
  GetRemainingTasksByPlanIdQueryVariables
>;
export const GetTasksDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getTasks' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'limit' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tasks' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'limit' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'limit' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'Task' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'Task' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TaskObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'assignee' } },
          { kind: 'Field', name: { kind: 'Name', value: 'category' } },
          { kind: 'Field', name: { kind: 'Name', value: 'completedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookRole' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookScope' } },
          { kind: 'Field', name: { kind: 'Name', value: 'hookSource' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'parentTaskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'project' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'requirementsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'skillSlug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'wave' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetTasksQuery, GetTasksQueryVariables>;
export const GetActivityByDateDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getActivityByDate' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ActivityByDateInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'activityByDate' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'ActivityByDate' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ActivityByDate' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ActivityByDateResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'commits' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
                { kind: 'Field', name: { kind: 'Name', value: 'repo' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sha' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskTitle' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'hasNext' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'outputChunks' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'content' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'iteration' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tasksUpdated' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetActivityByDateQuery,
  GetActivityByDateQueryVariables
>;
export const GetLastActivityDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getLastActivity' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'LastActivityInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'lastActivity' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'LastActivity' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'LastActivity' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'LastActivityResultObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'at' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'commit' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'repo' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sha' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'outputChunk' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'content' } },
                { kind: 'Field', name: { kind: 'Name', value: 'iteration' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'taskUpdate' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskTitle' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetLastActivityQuery,
  GetLastActivityQueryVariables
>;
export const GetPlanOutputStreamChunksDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getPlanOutputStreamChunks' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ListPlanOutputStreamChunksInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'planOutputStreamChunks' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanOutputStreamChunk' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanOutputStreamChunk' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanOutputStreamChunkObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'iteration' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetPlanOutputStreamChunksQuery,
  GetPlanOutputStreamChunksQueryVariables
>;
export const SearchDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'search' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'SearchInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'search' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'chunks' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'SearchChunk' },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'mode' } },
                { kind: 'Field', name: { kind: 'Name', value: 'reason' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SearchChunk' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SearchChunk' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'fusedScore' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'similarity' } },
          { kind: 'Field', name: { kind: 'Name', value: 'source' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourcePath' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourceRepo' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourceSha' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskTitle' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SearchQuery, SearchQueryVariables>;
export const GetDocumentDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getDocument' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'id' } },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'String' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'getDocument' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'id' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'id' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'SearchChunk' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SearchChunk' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SearchChunk' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'fusedScore' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'similarity' } },
          { kind: 'Field', name: { kind: 'Name', value: 'source' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourcePath' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourceRepo' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sourceSha' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskTitle' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetDocumentQuery, GetDocumentQueryVariables>;
export const ListSourcesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'listSources' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'listSources' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'plans' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'ListPlanSource' },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'sources' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'ListSourceInfo' },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ListPlanSource' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ListPlanSourceObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ListSourceInfo' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ListSourceInfoObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ListSourcesQuery, ListSourcesQueryVariables>;
export const GetPlanRunsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getPlanRuns' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'PlanRunsByPlanIdInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'planRunsByPlanId' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'PlanRunWithCheckout' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branch' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bullmqJobId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cancelRequestedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'heartbeatExpected' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isStale' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastHeartbeatAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'resumeOfRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'runKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'settledReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'usageLimitResetsAt' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'usageLimitType' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'PlanRunWithCheckout' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'checkout' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'filesystemPath' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'kind' } },
              ],
            },
          },
          { kind: 'FragmentSpread', name: { kind: 'Name', value: 'PlanRun' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetPlanRunsQuery, GetPlanRunsQueryVariables>;
export const DeliveredPlanMessagesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'deliveredPlanMessages' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'ListPlanMessagesInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'planMessages' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'body' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeliveredPlanMessagesQuery,
  DeliveredPlanMessagesQueryVariables
>;
export const StartWorkSessionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'startWorkSession' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'StartWorkSessionInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'startWorkSession' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'onBehalfOfUserId' },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'onBehalfOfVerified' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'toolName' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  StartWorkSessionMutation,
  StartWorkSessionMutationVariables
>;
export const RecordWorkArtifactDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'recordWorkArtifact' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'RecordWorkArtifactInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'recordWorkArtifact' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'RecordedWorkArtifact' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'RecordedWorkArtifact' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkArtifactObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'externalKey' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lifecycle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sessionId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'type' } },
          { kind: 'Field', name: { kind: 'Name', value: 'verification' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RecordWorkArtifactMutation,
  RecordWorkArtifactMutationVariables
>;
export const AttachWorkSessionSubjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'attachWorkSessionSubject' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'AttachWorkSessionSubjectInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'attachWorkSessionSubject' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'WorkSessionSubject' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'WorkSessionSubject' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionSubjectObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sessionId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AttachWorkSessionSubjectMutation,
  AttachWorkSessionSubjectMutationVariables
>;
export const EndWorkSessionDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'endWorkSession' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'EndWorkSessionInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'endWorkSession' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'EndedWorkSession' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'EndedWorkSession' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'closedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  EndWorkSessionMutation,
  EndWorkSessionMutationVariables
>;
export const WorkSessionsByPlanDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'workSessionsByPlan' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'WorkSessionsByPlanInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'workSessionsByPlan' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'input' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'WorkSessions' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'WorkSession' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'actorServiceAccountId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'actorUserId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'closedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'externalRef' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'onBehalfOfUserId' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'onBehalfOfVerified' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'planRunId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'summary' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolVersion' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'WorkSessions' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'WorkSessionListResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'sessions' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'WorkSession' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  WorkSessionsByPlanQuery,
  WorkSessionsByPlanQueryVariables
>;
