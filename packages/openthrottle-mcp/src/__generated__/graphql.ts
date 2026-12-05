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

export type AddPlanTagInput = {
  /** Plan to tag. */
  planId: string;
  /** Kebab-case tag slug from the caller's skill-tag vocabulary. */
  tag: string;
};

export type AddPlanToProjectInput = {
  /** Plan to add to the project */
  planId: string;
  /** Project to add the plan to */
  projectId: string;
};

export type AddProjectSkillTagInput = {
  /** Project whose skill row to tag. Omit to target the dogfood monorepo project. */
  projectId?: string | null | undefined;
  /** Skill slug (project_skills.slug). */
  slug: string;
  /** Kebab-case domain tag from the caller's skill-tag vocabulary. Phase tags are rejected. */
  tag: string;
};

export type AddProjectTagInput = {
  /** Project to tag. */
  projectId: string;
  /** Kebab-case tag slug from the caller's skill-tag vocabulary. */
  tag: string;
};

export type AddSkillTagInput = {
  /** Vocabulary axis for the tag: "domain" (default) or "phase". */
  dimension?: string | null | undefined;
  /** Kebab-case tag slug to add (e.g. "pr-review"). */
  tag: string;
};

export type AddTaskTagInput = {
  /** Kebab-case tag slug from the caller's skill-tag vocabulary. */
  tag: string;
  /** Task to tag. */
  taskId: string;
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

/** Derived lifecycle state of a blog post as the authoring surface shows it. LIVE is the only publicly visible state; SCHEDULED is PUBLISHED with a future publishedAt. */
export const BlogPostState = {
  Archived: 'ARCHIVED',
  Draft: 'DRAFT',
  Live: 'LIVE',
  Scheduled: 'SCHEDULED',
} as const;

export type BlogPostState = (typeof BlogPostState)[keyof typeof BlogPostState];
/** Lifecycle of a blog post. Only PUBLISHED posts whose publishedAt has passed are publicly visible; a PUBLISHED post with a future publishedAt is scheduled. */
export const BlogPostStatus = {
  Archived: 'ARCHIVED',
  Draft: 'DRAFT',
  Published: 'PUBLISHED',
} as const;

export type BlogPostStatus =
  (typeof BlogPostStatus)[keyof typeof BlogPostStatus];
/** The kind of record a blog write referenced by slug that does not exist. */
export const BlogReferenceEntity = {
  Author: 'AUTHOR',
  Tag: 'TAG',
} as const;

export type BlogReferenceEntity =
  (typeof BlogReferenceEntity)[keyof typeof BlogReferenceEntity];
export type ClaimPlanMessagesInput = {
  /** Plan whose pending inbox to claim. */
  planId: string;
  /** The claiming run (plan_runs.id), stamped on each delivered message. Omit only when no run row exists. */
  planRunId?: string | null | undefined;
  /** The task the agent is about to start; delivered messages and the audit chunk are attributed to it. */
  taskId?: string | null | undefined;
};

export type CodeSemanticSearchInput = {
  /** Max number of matches to return (default 10). */
  limit?: number | null | undefined;
  /** Number of ranked matches to skip before returning `limit` (default 0). Pages are slices of one ranking of at most 50 candidates, so offsets past `total` return no matches. */
  offset?: number | null | undefined;
  /** Natural-language query to embed and search by vector similarity. */
  query: string;
  /** Registered WorkspaceLocalRepository id to search within. Takes precedence over workspacePath; one of the two is required. */
  repositoryId?: string | null | undefined;
  /** Absolute path the caller is working in (e.g. an MCP client's cwd). Resolved to the registered repository whose checkout contains it; ignored when repositoryId is set. */
  workspacePath?: string | null | undefined;
};

export type CreateBlogPostInput = {
  /** Slug of an existing author (see upsertBlogAuthor). Omit for no byline. */
  authorSlug?: string | null | undefined;
  bodyMarkdown: string;
  coverImageAlt?: string | null | undefined;
  coverImageUrl?: string | null | undefined;
  excerpt?: string | null | undefined;
  seoDescription?: string | null | undefined;
  seoTitle?: string | null | undefined;
  /** Lowercase letters, digits and single hyphens (^[a-z0-9]+(-[a-z0-9]+)*$), e.g. "my-first-post". */
  slug: string;
  title: string;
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

export type CreateProjectInput = {
  description?: string | null | undefined;
  name: string;
  /**
   * NX project name (e.g. applications/openthrottle-server)
   * @deprecated Projects are initiatives, not Nx projects
   */
  nxProjectName?: string | null | undefined;
};

export type CreateScheduledAgentJobAsAgentInputType = {
  /** Shell commands the headless run may execute unprompted, as Bash(<pattern>) patterns without the wrapper (e.g. "pnpm run x *"). At most 20; claude and grok only. A non-empty list needs human approval. */
  allowedCommands?: Array<string> | null | undefined;
  /** 5- or 6-field cron pattern (may not fire every minute or sub-minute). Required when scheduleKind is cron (the default); ignored otherwise. */
  cronPattern?: string | null | undefined;
  /** Agent driver id (antigravity | claude | codex | cursor | grok | opencode). */
  driverId: string;
  /** Whether the schedule starts enabled (default true). */
  enabled?: boolean | null | undefined;
  /** Caller-chosen key (1-200 characters) that makes a retried create safe: a second create with the same key returns the job the first one made instead of a duplicate. Unique per owner. */
  idempotencyKey: string;
  /** For scheduleKind interval: ms from the end of one run to the start of the next; at least 60000. */
  intervalMs?: number | null | undefined;
  /** Misfire policy for late fires: skip (default) or catch_up_once. */
  misfirePolicy?: string | null | undefined;
  /** How late (ms) a fire may start and still run; at least 60000. Omit for 10 minutes. */
  misfireThresholdMs?: number | null | undefined;
  /** Model preset; omit for the driver default. */
  model?: string | null | undefined;
  /** Human-friendly schedule name. */
  name: string;
  /** Prompt passed to the agent CLI. */
  prompt: string;
  /** Registered repository checkout to run in; must belong to the caller. */
  repositoryCheckoutId: string;
  /** For scheduleKind once: when to run, as ISO 8601 with an offset (e.g. 2026-11-03T09:00:00-08:00 or ...Z); must be in the future. */
  runAt?: string | null | undefined;
  /** How the schedule fires: cron (default), interval or once. */
  scheduleKind?: string | null | undefined;
  /** Per-run timeout override in ms; omit for the queue default. */
  timeoutMs?: number | null | undefined;
  /** IANA timezone; omit for UTC. */
  timezone?: string | null | undefined;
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

export type DeletePlanOutputInput = {
  /** Delete a single chunk by id (must belong to planId). Omit to clear all chunks for planId instead. */
  chunkId?: string | null | undefined;
  /** Plan id to delete output chunks for */
  planId: string;
  /** When clearing (chunkId omitted), scope the clear to chunks attributed to this task id. */
  taskId?: string | null | undefined;
};

export type DeleteProjectInput = {
  /** Project id to delete */
  id: string;
};

export type DeleteTagActionRuleInput = {
  /** Rule to soft delete (its ledger rows are kept). */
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

export type GetAgentConversationMessagesInput = {
  conversationId: string;
  /** Count offset back from the newest message, so limit N returns the newest N (still sorted oldest first) and hasNextPage means older messages remain. Default false: offset counts from the oldest */
  fromNewest?: boolean | null | undefined;
  /** Page size. Omitted means the list's default; out of range is rejected */
  limit?: number | null | undefined;
  /** Rows to skip, 0 or more. Omitted means 0 */
  offset?: number | null | undefined;
};

/** Which plan (and optionally which task) to draft git text for. */
export type GitTextDraftInput = {
  /** The plan the branch, PR and commits belong to. */
  planId: string;
  /** The target repo's PR template (its raw markdown). The body keeps its headings and checklists and fills the first section. Omit for the default sections. */
  pullRequestTemplate?: string | null | undefined;
  /** Conventional-commit scope, e.g. the Nx project touched; send one the repo's commitlint accepts. Omitted or malformed, the header has no scope: type: subject. */
  scope?: string | null | undefined;
  /** A task of the plan to draft a commit message for. Omit for the branch and PR only. */
  taskId?: string | null | undefined;
};

export type LastActivityInput = {
  /** Plan ID (UUID). Returns the single most recent activity for this plan. */
  planId: string;
  /** Optional task ID to scope the last activity to that task. */
  taskId?: string | null | undefined;
};

export type LinkProjectRepositoryInput = {
  /** Project to link the repository to */
  projectId: string;
  /** Repository to link */
  repositoryId: string;
};

export type ListAgentConversationsInput = {
  /** Page size. Omitted means the list's default; out of range is rejected */
  limit?: number | null | undefined;
  /** Rows to skip, 0 or more. Omitted means 0 */
  offset?: number | null | undefined;
  /** Filter by status: active or archived (default active) */
  status?: string | null | undefined;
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

export type RemovePlanFromProjectInput = {
  /** Plan to remove from its project */
  planId: string;
};

export type RemovePlanTagInput = {
  /** Plan to remove the tag from. */
  planId: string;
  /** Tag slug to remove. */
  tag: string;
};

export type RemoveProjectSkillTagInput = {
  /** Project whose skill row to untag. Omit to target the dogfood monorepo project. */
  projectId?: string | null | undefined;
  /** Skill slug (project_skills.slug). */
  slug: string;
  /** Tag slug to remove. */
  tag: string;
};

export type RemoveProjectTagInput = {
  /** Project to remove the tag from. */
  projectId: string;
  /** Tag slug to remove. */
  tag: string;
};

export type RemoveSkillTagInput = {
  /** Tag slug to remove. */
  tag: string;
};

export type RemoveTaskTagInput = {
  /** Tag slug to remove. */
  tag: string;
  /** Task to remove the tag from. */
  taskId: string;
};

export type RenameSkillTagInput = {
  /** Existing tag slug to rename. */
  from: string;
  /** New kebab-case tag slug. */
  to: string;
};

export type ReorderPlanTasksInput = {
  /** Plan id whose tasks are being reordered */
  planId: string;
  /** Task ids in desired order; sortOrder is reassigned 1000, 2000, … atomically */
  taskIds: Array<string>;
};

export type ReorderProjectPlansInput = {
  /** Plan ids in desired order; project_sort_order is reassigned 1000, 2000, … atomically. Plans of the project that are not listed follow in their existing order. */
  planIds: Array<string>;
  /** Project whose plans are being reordered */
  projectId: string;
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

export type SetBlogPostTagsInput = {
  postId: string;
  /** Slugs of existing tags (see upsertBlogTag). Replaces the post's whole tag set; an empty list removes every tag. */
  tagSlugs: Array<string>;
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

export type SkillAvailabilityRuleInput = {
  /** Environment qualifier: omit/null for all environments, or a known environment name (such as "ci" or "interactive") to scope the rule. */
  environment?: string | null | undefined;
  /** Skill slugs to allow (rung 1 exceptions). */
  slugAllow?: Array<string>;
  /** Skill slugs to deny (rung 1 exceptions). */
  slugDeny?: Array<string>;
  /** Tags to allow (rung 2). Must be in the caller's skill-tag vocabulary. */
  tagAllow?: Array<string>;
  /** Tags to deny (rung 2). Must be in the caller's skill-tag vocabulary. */
  tagDeny?: Array<string>;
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

export type UnlinkProjectRepositoryInput = {
  /** Project to unlink the repository from */
  projectId: string;
  /** Repository to unlink */
  repositoryId: string;
};

/** Partial update. Omitted fields are unchanged; null clears a nullable field. Status and publishedAt change only through publish / unpublish / archive. */
export type UpdateBlogPostInput = {
  /** Slug of an existing author; null removes the byline. */
  authorSlug?: string | null | undefined;
  /** Must not be null. */
  bodyMarkdown?: string | null | undefined;
  coverImageAlt?: string | null | undefined;
  coverImageUrl?: string | null | undefined;
  excerpt?: string | null | undefined;
  /** The post's updatedAt as last read. When set and the post has changed since, nothing is written and BlogPostStaleWriteError is returned. Omit to skip the check. */
  expectedUpdatedAt?: string | null | undefined;
  id: string;
  seoDescription?: string | null | undefined;
  seoTitle?: string | null | undefined;
  /** Lowercase letters, digits and single hyphens (^[a-z0-9]+(-[a-z0-9]+)*$), e.g. "my-first-post". Must not be null. */
  slug?: string | null | undefined;
  /** Must not be null. */
  title?: string | null | undefined;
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

export type UpdateProjectInput = {
  description?: string | null | undefined;
  /** Project id to update */
  id: string;
  name?: string | null | undefined;
  /**
   * NX project name (e.g. applications/openthrottle-server)
   * @deprecated Projects are initiatives, not Nx projects
   */
  nxProjectName?: string | null | undefined;
};

export type UpdateScheduledAgentJobAsAgentInputType = {
  /** Replaces the allowlist (see create); [] clears it. A non-empty list needs human approval. */
  allowedCommands?: Array<string> | null | undefined;
  cronPattern?: string | null | undefined;
  driverId?: string | null | undefined;
  /** Enable or disable the job. Cannot enable a job that is still awaiting human approval. */
  enabled?: boolean | null | undefined;
  /** Schedule to update. */
  id: string;
  /** For scheduleKind interval: ms from the end of one run to the start of the next; at least 60000. */
  intervalMs?: number | null | undefined;
  /** Misfire policy for late fires: skip or catch_up_once. */
  misfirePolicy?: string | null | undefined;
  /** How late (ms) a fire may start and still run; at least 60000. */
  misfireThresholdMs?: number | null | undefined;
  model?: string | null | undefined;
  name?: string | null | undefined;
  prompt?: string | null | undefined;
  /** Registered repository checkout to run in; must belong to the caller. Takes precedence over cwd. */
  repositoryCheckoutId?: string | null | undefined;
  /** For scheduleKind once: when to run, as ISO 8601 with an offset; a changed time must be in the future. */
  runAt?: string | null | undefined;
  /** How the schedule fires: cron, interval or once. Omit to keep the current kind. */
  scheduleKind?: string | null | undefined;
  timeoutMs?: number | null | undefined;
  timezone?: string | null | undefined;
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

export type UpsertTagActionRuleInput = {
  /** JSON-encoded action payload (validated per action type). */
  actionPayloadJson: string;
  /** Action type: "inject-task", "availability-exception", "promote-task-to-plan" or "attach-prompt". */
  actionType: string;
  enabled?: boolean | null | undefined;
  /** Optional environment qualifier, such as ci or interactive. */
  environment?: string | null | undefined;
  /** When present, updates the existing rule (must belong to the caller). */
  id?: string | null | undefined;
  /** Optional project scope; null matches plans in every project. Matched against the plan's project, independently of repositoryId (the two scopes do not nest). */
  projectId?: string | null | undefined;
  /** Optional repository scope; null matches plans in every repository. */
  repositoryId?: string | null | undefined;
  /** Optional plan-status qualifier (e.g. PENDING). */
  status?: string | null | undefined;
  /** Tags that must ALL be present (AND); empty matches every plan. */
  tagAll?: Array<string>;
  /** Human-readable label for the rule (required, non-empty). */
  title: string;
};

export type WorkSessionsByPlanInput = {
  /** Plan id to list sessions for */
  planId: string;
};

export type AgentConversationFragment = {
  createdAt: string;
  id: string;
  metadataJson: string | null;
  modelName: string | null;
  modelProvider: string | null;
  planId: string | null;
  projectId: string | null;
  status: string;
  title: string | null;
  updatedAt: string;
  userId: string;
};

export type AgentConversationMessageFragment = {
  content: string;
  conversationId: string;
  createdAt: string;
  id: string;
  role: string;
  routingConfidence: number | null;
  routingModel: string | null;
  routingReason: string | null;
  routingTier: string | null;
  sortOrder: number;
  toolMetadataJson: string | null;
};

export type GetAgentConversationQueryVariables = Exact<{
  id: string;
}>;

export type GetAgentConversationQuery = {
  getAgentConversation: {
    createdAt: string;
    id: string;
    metadataJson: string | null;
    modelName: string | null;
    modelProvider: string | null;
    planId: string | null;
    projectId: string | null;
    status: string;
    title: string | null;
    updatedAt: string;
    userId: string;
  } | null;
};

export type GetAgentConversationMessagesQueryVariables = Exact<{
  input: GetAgentConversationMessagesInput;
}>;

export type GetAgentConversationMessagesQuery = {
  getAgentConversationMessages: {
    totalCount: number;
    items: Array<{
      content: string;
      conversationId: string;
      createdAt: string;
      id: string;
      role: string;
      routingConfidence: number | null;
      routingModel: string | null;
      routingReason: string | null;
      routingTier: string | null;
      sortOrder: number;
      toolMetadataJson: string | null;
    }>;
  };
};

export type ListAgentConversationsQueryVariables = Exact<{
  input?: ListAgentConversationsInput | null | undefined;
}>;

export type ListAgentConversationsQuery = {
  listAgentConversations: {
    totalCount: number;
    items: Array<{
      createdAt: string;
      id: string;
      metadataJson: string | null;
      modelName: string | null;
      modelProvider: string | null;
      planId: string | null;
      projectId: string | null;
      status: string;
      title: string | null;
      updatedAt: string;
      userId: string;
    }>;
  };
};

export type AgentCliAuthStatusFragment = {
  accountEmail: string | null;
  activeCredential: string;
  apiKeyOverridesSubscription: boolean;
  authMethod: string | null;
  loggedIn: boolean;
  organizationName: string | null;
  subscriptionType: string | null;
  warning: string | null;
};

export type AgentCliOptionFragment = {
  chatCapable: boolean;
  driver: string;
  label: string;
  models: Array<string>;
  version: string | null;
  auth: {
    accountEmail: string | null;
    activeCredential: string;
    apiKeyOverridesSubscription: boolean;
    authMethod: string | null;
    loggedIn: boolean;
    organizationName: string | null;
    subscriptionType: string | null;
    warning: string | null;
  } | null;
  authState: { detail: string | null; status: string };
  capabilities: {
    approvals: boolean;
    editApprovals: boolean;
    imageInput: boolean;
    mcpInjection: boolean;
    replaysFullHistory: boolean;
    resume: boolean;
    steering: boolean;
  };
};

export type DiscoverAgentClisQueryVariables = Exact<{ [key: string]: never }>;

export type DiscoverAgentClisQuery = {
  discoverAgentClis: {
    scannedAt: string;
    totalCount: number;
    agents: Array<{
      chatCapable: boolean;
      driver: string;
      label: string;
      models: Array<string>;
      version: string | null;
      auth: {
        accountEmail: string | null;
        activeCredential: string;
        apiKeyOverridesSubscription: boolean;
        authMethod: string | null;
        loggedIn: boolean;
        organizationName: string | null;
        subscriptionType: string | null;
        warning: string | null;
      } | null;
      authState: { detail: string | null; status: string };
      capabilities: {
        approvals: boolean;
        editApprovals: boolean;
        imageInput: boolean;
        mcpInjection: boolean;
        replaysFullHistory: boolean;
        resume: boolean;
        steering: boolean;
      };
    }>;
  };
};

export type BlogAuthorFragment = {
  avatarUrl: string | null;
  bio: string | null;
  displayName: string;
  slug: string;
};

export type BlogTagFragment = {
  description: string | null;
  name: string;
  slug: string;
};

export type BlogPostAdminFieldsFragment = {
  bodyMarkdown: string;
  coverImageAlt: string | null;
  coverImageUrl: string | null;
  createdAt: string;
  excerpt: string | null;
  id: string;
  lastEditedBy: string | null;
  publishedAt: string | null;
  seoDescription: string | null;
  seoTitle: string | null;
  slug: string;
  state: BlogPostState;
  status: BlogPostStatus;
  title: string;
  updatedAt: string;
  author: {
    avatarUrl: string | null;
    bio: string | null;
    displayName: string;
    slug: string;
  } | null;
  tags: Array<{ description: string | null; name: string; slug: string }>;
};

export type BlogPostAdminSummaryFieldsFragment = {
  createdAt: string;
  excerpt: string | null;
  id: string;
  lastEditedBy: string | null;
  publishedAt: string | null;
  slug: string;
  state: BlogPostState;
  status: BlogPostStatus;
  title: string;
  updatedAt: string;
  author: { displayName: string; slug: string } | null;
  tags: Array<{ name: string; slug: string }>;
};

type BlogAdminPostResult_BlogPostAdminObject_Fragment = {
  __typename: 'BlogPostAdminObject';
  bodyMarkdown: string;
  coverImageAlt: string | null;
  coverImageUrl: string | null;
  createdAt: string;
  excerpt: string | null;
  id: string;
  lastEditedBy: string | null;
  publishedAt: string | null;
  seoDescription: string | null;
  seoTitle: string | null;
  slug: string;
  state: BlogPostState;
  status: BlogPostStatus;
  title: string;
  updatedAt: string;
  author: {
    avatarUrl: string | null;
    bio: string | null;
    displayName: string;
    slug: string;
  } | null;
  tags: Array<{ description: string | null; name: string; slug: string }>;
};

type BlogAdminPostResult_BlogPostNotFoundError_Fragment = {
  __typename: 'BlogPostNotFoundError';
  message: string;
};

export type BlogAdminPostResultFragment =
  | BlogAdminPostResult_BlogPostAdminObject_Fragment
  | BlogAdminPostResult_BlogPostNotFoundError_Fragment;

type CreateBlogPostResult_BlogCoverAltRequiredError_Fragment = {
  __typename: 'BlogCoverAltRequiredError';
  message: string;
};

type CreateBlogPostResult_BlogPostAdminObject_Fragment = {
  __typename: 'BlogPostAdminObject';
  bodyMarkdown: string;
  coverImageAlt: string | null;
  coverImageUrl: string | null;
  createdAt: string;
  excerpt: string | null;
  id: string;
  lastEditedBy: string | null;
  publishedAt: string | null;
  seoDescription: string | null;
  seoTitle: string | null;
  slug: string;
  state: BlogPostState;
  status: BlogPostStatus;
  title: string;
  updatedAt: string;
  author: {
    avatarUrl: string | null;
    bio: string | null;
    displayName: string;
    slug: string;
  } | null;
  tags: Array<{ description: string | null; name: string; slug: string }>;
};

type CreateBlogPostResult_BlogReferenceNotFoundError_Fragment = {
  __typename: 'BlogReferenceNotFoundError';
  entity: BlogReferenceEntity;
  key: string;
  message: string;
};

type CreateBlogPostResult_BlogSlugConflictError_Fragment = {
  __typename: 'BlogSlugConflictError';
  message: string;
  slug: string;
};

export type CreateBlogPostResultFragment =
  | CreateBlogPostResult_BlogCoverAltRequiredError_Fragment
  | CreateBlogPostResult_BlogPostAdminObject_Fragment
  | CreateBlogPostResult_BlogReferenceNotFoundError_Fragment
  | CreateBlogPostResult_BlogSlugConflictError_Fragment;

type UpdateBlogPostResult_BlogCoverAltRequiredError_Fragment = {
  __typename: 'BlogCoverAltRequiredError';
  message: string;
};

type UpdateBlogPostResult_BlogPostAdminObject_Fragment = {
  __typename: 'BlogPostAdminObject';
  bodyMarkdown: string;
  coverImageAlt: string | null;
  coverImageUrl: string | null;
  createdAt: string;
  excerpt: string | null;
  id: string;
  lastEditedBy: string | null;
  publishedAt: string | null;
  seoDescription: string | null;
  seoTitle: string | null;
  slug: string;
  state: BlogPostState;
  status: BlogPostStatus;
  title: string;
  updatedAt: string;
  author: {
    avatarUrl: string | null;
    bio: string | null;
    displayName: string;
    slug: string;
  } | null;
  tags: Array<{ description: string | null; name: string; slug: string }>;
};

type UpdateBlogPostResult_BlogPostNotFoundError_Fragment = {
  __typename: 'BlogPostNotFoundError';
  message: string;
};

type UpdateBlogPostResult_BlogPostPublishPermissionRequiredError_Fragment = {
  __typename: 'BlogPostPublishPermissionRequiredError';
  message: string;
};

type UpdateBlogPostResult_BlogPostStaleWriteError_Fragment = {
  __typename: 'BlogPostStaleWriteError';
  currentUpdatedAt: string;
  message: string;
};

type UpdateBlogPostResult_BlogReferenceNotFoundError_Fragment = {
  __typename: 'BlogReferenceNotFoundError';
  entity: BlogReferenceEntity;
  key: string;
  message: string;
};

type UpdateBlogPostResult_BlogSlugConflictError_Fragment = {
  __typename: 'BlogSlugConflictError';
  message: string;
  slug: string;
};

export type UpdateBlogPostResultFragment =
  | UpdateBlogPostResult_BlogCoverAltRequiredError_Fragment
  | UpdateBlogPostResult_BlogPostAdminObject_Fragment
  | UpdateBlogPostResult_BlogPostNotFoundError_Fragment
  | UpdateBlogPostResult_BlogPostPublishPermissionRequiredError_Fragment
  | UpdateBlogPostResult_BlogPostStaleWriteError_Fragment
  | UpdateBlogPostResult_BlogReferenceNotFoundError_Fragment
  | UpdateBlogPostResult_BlogSlugConflictError_Fragment;

type SetBlogPostTagsResult_BlogPostAdminObject_Fragment = {
  __typename: 'BlogPostAdminObject';
  bodyMarkdown: string;
  coverImageAlt: string | null;
  coverImageUrl: string | null;
  createdAt: string;
  excerpt: string | null;
  id: string;
  lastEditedBy: string | null;
  publishedAt: string | null;
  seoDescription: string | null;
  seoTitle: string | null;
  slug: string;
  state: BlogPostState;
  status: BlogPostStatus;
  title: string;
  updatedAt: string;
  author: {
    avatarUrl: string | null;
    bio: string | null;
    displayName: string;
    slug: string;
  } | null;
  tags: Array<{ description: string | null; name: string; slug: string }>;
};

type SetBlogPostTagsResult_BlogPostNotFoundError_Fragment = {
  __typename: 'BlogPostNotFoundError';
  message: string;
};

type SetBlogPostTagsResult_BlogPostPublishPermissionRequiredError_Fragment = {
  __typename: 'BlogPostPublishPermissionRequiredError';
  message: string;
};

type SetBlogPostTagsResult_BlogReferenceNotFoundError_Fragment = {
  __typename: 'BlogReferenceNotFoundError';
  entity: BlogReferenceEntity;
  key: string;
  message: string;
};

export type SetBlogPostTagsResultFragment =
  | SetBlogPostTagsResult_BlogPostAdminObject_Fragment
  | SetBlogPostTagsResult_BlogPostNotFoundError_Fragment
  | SetBlogPostTagsResult_BlogPostPublishPermissionRequiredError_Fragment
  | SetBlogPostTagsResult_BlogReferenceNotFoundError_Fragment;

export type ListBlogPostsQueryVariables = Exact<{
  after?: string | null | undefined;
  first?: number;
  search?: string | null | undefined;
  state?: Array<BlogPostState> | BlogPostState | null | undefined;
}>;

export type ListBlogPostsQuery = {
  blogAdminPosts: {
    endCursor: string | null;
    hasNextPage: boolean;
    items: Array<{
      createdAt: string;
      excerpt: string | null;
      id: string;
      lastEditedBy: string | null;
      publishedAt: string | null;
      slug: string;
      state: BlogPostState;
      status: BlogPostStatus;
      title: string;
      updatedAt: string;
      author: { displayName: string; slug: string } | null;
      tags: Array<{ name: string; slug: string }>;
    }>;
  };
};

export type GetBlogPostQueryVariables = Exact<{
  id?: string | null | undefined;
  slug?: string | null | undefined;
}>;

export type GetBlogPostQuery = {
  blogAdminPost:
    | {
        __typename: 'BlogPostAdminObject';
        bodyMarkdown: string;
        coverImageAlt: string | null;
        coverImageUrl: string | null;
        createdAt: string;
        excerpt: string | null;
        id: string;
        lastEditedBy: string | null;
        publishedAt: string | null;
        seoDescription: string | null;
        seoTitle: string | null;
        slug: string;
        state: BlogPostState;
        status: BlogPostStatus;
        title: string;
        updatedAt: string;
        author: {
          avatarUrl: string | null;
          bio: string | null;
          displayName: string;
          slug: string;
        } | null;
        tags: Array<{ description: string | null; name: string; slug: string }>;
      }
    | { __typename: 'BlogPostNotFoundError'; message: string };
};

export type ListBlogTagsQueryVariables = Exact<{ [key: string]: never }>;

export type ListBlogTagsQuery = {
  blogAdminTags: Array<{
    description: string | null;
    name: string;
    slug: string;
  }>;
};

export type ListBlogAuthorsQueryVariables = Exact<{ [key: string]: never }>;

export type ListBlogAuthorsQuery = {
  blogAdminAuthors: Array<{
    avatarUrl: string | null;
    bio: string | null;
    displayName: string;
    slug: string;
  }>;
};

export type CreateBlogPostMutationVariables = Exact<{
  input: CreateBlogPostInput;
}>;

export type CreateBlogPostMutation = {
  createBlogPost:
    | { __typename: 'BlogCoverAltRequiredError'; message: string }
    | {
        __typename: 'BlogPostAdminObject';
        bodyMarkdown: string;
        coverImageAlt: string | null;
        coverImageUrl: string | null;
        createdAt: string;
        excerpt: string | null;
        id: string;
        lastEditedBy: string | null;
        publishedAt: string | null;
        seoDescription: string | null;
        seoTitle: string | null;
        slug: string;
        state: BlogPostState;
        status: BlogPostStatus;
        title: string;
        updatedAt: string;
        author: {
          avatarUrl: string | null;
          bio: string | null;
          displayName: string;
          slug: string;
        } | null;
        tags: Array<{ description: string | null; name: string; slug: string }>;
      }
    | {
        __typename: 'BlogReferenceNotFoundError';
        entity: BlogReferenceEntity;
        key: string;
        message: string;
      }
    | { __typename: 'BlogSlugConflictError'; message: string; slug: string };
};

export type UpdateBlogPostMutationVariables = Exact<{
  input: UpdateBlogPostInput;
}>;

export type UpdateBlogPostMutation = {
  updateBlogPost:
    | { __typename: 'BlogCoverAltRequiredError'; message: string }
    | {
        __typename: 'BlogPostAdminObject';
        bodyMarkdown: string;
        coverImageAlt: string | null;
        coverImageUrl: string | null;
        createdAt: string;
        excerpt: string | null;
        id: string;
        lastEditedBy: string | null;
        publishedAt: string | null;
        seoDescription: string | null;
        seoTitle: string | null;
        slug: string;
        state: BlogPostState;
        status: BlogPostStatus;
        title: string;
        updatedAt: string;
        author: {
          avatarUrl: string | null;
          bio: string | null;
          displayName: string;
          slug: string;
        } | null;
        tags: Array<{ description: string | null; name: string; slug: string }>;
      }
    | { __typename: 'BlogPostNotFoundError'; message: string }
    | { __typename: 'BlogPostPublishPermissionRequiredError'; message: string }
    | {
        __typename: 'BlogPostStaleWriteError';
        currentUpdatedAt: string;
        message: string;
      }
    | {
        __typename: 'BlogReferenceNotFoundError';
        entity: BlogReferenceEntity;
        key: string;
        message: string;
      }
    | { __typename: 'BlogSlugConflictError'; message: string; slug: string };
};

export type SetBlogPostTagsMutationVariables = Exact<{
  input: SetBlogPostTagsInput;
}>;

export type SetBlogPostTagsMutation = {
  setBlogPostTags:
    | {
        __typename: 'BlogPostAdminObject';
        bodyMarkdown: string;
        coverImageAlt: string | null;
        coverImageUrl: string | null;
        createdAt: string;
        excerpt: string | null;
        id: string;
        lastEditedBy: string | null;
        publishedAt: string | null;
        seoDescription: string | null;
        seoTitle: string | null;
        slug: string;
        state: BlogPostState;
        status: BlogPostStatus;
        title: string;
        updatedAt: string;
        author: {
          avatarUrl: string | null;
          bio: string | null;
          displayName: string;
          slug: string;
        } | null;
        tags: Array<{ description: string | null; name: string; slug: string }>;
      }
    | { __typename: 'BlogPostNotFoundError'; message: string }
    | { __typename: 'BlogPostPublishPermissionRequiredError'; message: string }
    | {
        __typename: 'BlogReferenceNotFoundError';
        entity: BlogReferenceEntity;
        key: string;
        message: string;
      };
};

export type CodeSearchMatchFragment = {
  content: string;
  endLine: number;
  path: string;
  score: number;
  startLine: number;
};

export type SearchCodeQueryVariables = Exact<{
  input: CodeSemanticSearchInput;
}>;

export type SearchCodeQuery = {
  codeSemanticSearch: {
    available: boolean;
    matches: Array<{
      content: string;
      endLine: number;
      path: string;
      score: number;
      startLine: number;
    }>;
  };
};

export type EmbeddingsHealthFragment = {
  detail: string | null;
  dims: number | null;
  model: string | null;
  provider: string;
  queueDepth: number | null;
  staleCount: number;
  status: string;
  coverage: Array<{
    embedded: number;
    entity: string;
    stale: number;
    table: string;
    total: number;
  }>;
};

export type UserEnvFileHealthFragment = { endpoint: string; token: string };

export type ServerHealthWithEmbeddingsFragment = {
  api: string;
  database: string;
  redis: string;
  websocket: string;
  embeddings: {
    detail: string | null;
    dims: number | null;
    model: string | null;
    provider: string;
    queueDepth: number | null;
    staleCount: number;
    status: string;
    coverage: Array<{
      embedded: number;
      entity: string;
      stale: number;
      table: string;
      total: number;
    }>;
  } | null;
  userEnvFile: { endpoint: string; token: string } | null;
};

export type GetServerHealthWithEmbeddingsQueryVariables = Exact<{
  [key: string]: never;
}>;

export type GetServerHealthWithEmbeddingsQuery = {
  serverHealth: {
    api: string;
    database: string;
    redis: string;
    websocket: string;
    embeddings: {
      detail: string | null;
      dims: number | null;
      model: string | null;
      provider: string;
      queueDepth: number | null;
      staleCount: number;
      status: string;
      coverage: Array<{
        embedded: number;
        entity: string;
        stale: number;
        table: string;
        total: number;
      }>;
    } | null;
    userEnvFile: { endpoint: string; token: string } | null;
  };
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

export type GitTextDraftFragment = {
  branchName: string;
  commitMessage: string | null;
  pullRequestBody: string;
  pullRequestTitle: string;
};

export type GitTextDraftQueryVariables = Exact<{
  input: GitTextDraftInput;
}>;

export type GitTextDraftQuery = {
  gitTextDraft: {
    branchName: string;
    commitMessage: string | null;
    pullRequestBody: string;
    pullRequestTitle: string;
  };
};

export type DiscoverLocalModelsQueryVariables = Exact<{ [key: string]: never }>;

export type DiscoverLocalModelsQuery = {
  discoverLocalModels: {
    scannedAt: string;
    scannedHosts: Array<string>;
    totalCount: number;
    endpoints: Array<{
      baseUrl: string;
      host: string;
      models: Array<string>;
      port: number;
      provider: string | null;
      visionModels: Array<string>;
    }>;
  };
};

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

export type ViewerOAuthScopesQueryVariables = Exact<{ [key: string]: never }>;

export type ViewerOAuthScopesQuery = {
  viewerOAuthScopes: Array<string> | null;
};

export type DeletePlanOutputMutationVariables = Exact<{
  input: DeletePlanOutputInput;
}>;

export type DeletePlanOutputMutation = {
  deletePlanOutput: { deletedCount: number };
};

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

export type AddPlanTagMutationVariables = Exact<{
  input: AddPlanTagInput;
}>;

export type AddPlanTagMutation = {
  addPlanTag: {
    confidence: number | null;
    createdAt: string;
    dimension: string;
    id: string;
    planId: string;
    source: string;
    tag: string;
    updatedAt: string;
  };
};

export type RemovePlanTagMutationVariables = Exact<{
  input: RemovePlanTagInput;
}>;

export type RemovePlanTagMutation = { removePlanTag: boolean };

export type AddProjectTagMutationVariables = Exact<{
  input: AddProjectTagInput;
}>;

export type AddProjectTagMutation = {
  addProjectTag: {
    confidence: number | null;
    createdAt: string;
    dimension: string;
    id: string;
    projectId: string;
    source: string;
    tag: string;
    updatedAt: string;
  };
};

export type RemoveProjectTagMutationVariables = Exact<{
  input: RemoveProjectTagInput;
}>;

export type RemoveProjectTagMutation = { removeProjectTag: boolean };

export type AddTaskTagMutationVariables = Exact<{
  input: AddTaskTagInput;
}>;

export type AddTaskTagMutation = {
  addTaskTag: {
    confidence: number | null;
    createdAt: string;
    dimension: string;
    id: string;
    source: string;
    tag: string;
    taskId: string;
    updatedAt: string;
  };
};

export type RemoveTaskTagMutationVariables = Exact<{
  input: RemoveTaskTagInput;
}>;

export type RemoveTaskTagMutation = { removeTaskTag: boolean };

export type AddProjectSkillTagMutationVariables = Exact<{
  input: AddProjectSkillTagInput;
}>;

export type AddProjectSkillTagMutation = {
  addProjectSkillTag: {
    description: string | null;
    orphanedAt: string | null;
    slug: string;
    source: string;
    sourceUrl: string | null;
    staticDisableModelInvocation: boolean | null;
    tags: Array<string>;
  };
};

export type RemoveProjectSkillTagMutationVariables = Exact<{
  input: RemoveProjectSkillTagInput;
}>;

export type RemoveProjectSkillTagMutation = { removeProjectSkillTag: boolean };

export type ProjectPlanFragment = {
  id: string;
  projectId: string | null;
  projectSortOrder: number | null;
  status: string;
  title: string;
};

export type AddPlanToProjectMutationVariables = Exact<{
  input: AddPlanToProjectInput;
}>;

export type AddPlanToProjectMutation = {
  addPlanToProject: {
    id: string;
    projectId: string | null;
    projectSortOrder: number | null;
    status: string;
    title: string;
  };
};

export type ProjectPlansQueryVariables = Exact<{
  projectId: string;
}>;

export type ProjectPlansQuery = {
  projectPlans: Array<{
    id: string;
    projectId: string | null;
    projectSortOrder: number | null;
    status: string;
    title: string;
  }>;
};

export type RemovePlanFromProjectMutationVariables = Exact<{
  input: RemovePlanFromProjectInput;
}>;

export type RemovePlanFromProjectMutation = {
  removePlanFromProject: {
    id: string;
    projectId: string | null;
    projectSortOrder: number | null;
    status: string;
    title: string;
  };
};

export type ReorderProjectPlansMutationVariables = Exact<{
  input: ReorderProjectPlansInput;
}>;

export type ReorderProjectPlansMutation = {
  reorderProjectPlans: Array<{
    id: string;
    projectId: string | null;
    projectSortOrder: number | null;
    status: string;
    title: string;
  }>;
};

export type LinkProjectRepositoryMutationVariables = Exact<{
  input: LinkProjectRepositoryInput;
}>;

export type LinkProjectRepositoryMutation = {
  linkProjectRepository: {
    createdAt: string;
    id: string;
    projectId: string;
    repositoryId: string;
  };
};

export type UnlinkProjectRepositoryMutationVariables = Exact<{
  input: UnlinkProjectRepositoryInput;
}>;

export type UnlinkProjectRepositoryMutation = {
  unlinkProjectRepository: boolean;
};

export type McpProjectSummaryFragment = {
  description: string | null;
  id: string;
  isFavorite: boolean;
  name: string;
  updatedAt: string;
  plans: Array<{ id: string }> | null;
  repositories: Array<{
    id: string;
    name: string;
    normalizedRemoteUrl: string | null;
  }>;
};

export type McpListProjectsQueryVariables = Exact<{ [key: string]: never }>;

export type McpListProjectsQuery = {
  projects: Array<{
    description: string | null;
    id: string;
    isFavorite: boolean;
    name: string;
    updatedAt: string;
    plans: Array<{ id: string }> | null;
    repositories: Array<{
      id: string;
      name: string;
      normalizedRemoteUrl: string | null;
    }>;
  }>;
};

export type McpGetProjectQueryVariables = Exact<{
  id: string;
}>;

export type McpGetProjectQuery = {
  project: {
    createdAt: string;
    description: string | null;
    id: string;
    isFavorite: boolean;
    name: string;
    updatedAt: string;
    plans: Array<{ id: string }> | null;
    repositories: Array<{
      id: string;
      name: string;
      normalizedRemoteUrl: string | null;
    }>;
  } | null;
};

export type McpCreateProjectMutationVariables = Exact<{
  input: CreateProjectInput;
}>;

export type McpCreateProjectMutation = {
  createProject: {
    createdAt: string;
    description: string | null;
    id: string;
    isFavorite: boolean;
    name: string;
    updatedAt: string;
    plans: Array<{ id: string }> | null;
    repositories: Array<{
      id: string;
      name: string;
      normalizedRemoteUrl: string | null;
    }>;
  };
};

export type McpUpdateProjectMutationVariables = Exact<{
  input: UpdateProjectInput;
}>;

export type McpUpdateProjectMutation = {
  updateProject: {
    createdAt: string;
    description: string | null;
    id: string;
    isFavorite: boolean;
    name: string;
    updatedAt: string;
    plans: Array<{ id: string }> | null;
    repositories: Array<{
      id: string;
      name: string;
      normalizedRemoteUrl: string | null;
    }>;
  } | null;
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

export type ScheduledJobFragment = {
  allowedCommands: Array<string>;
  approvalState: string;
  createdAt: string;
  createdVia: string;
  cronPattern: string | null;
  driverId: string;
  enabled: boolean;
  id: string;
  intervalMs: number | null;
  lastRunAt: string | null;
  misfirePolicy: string;
  model: string | null;
  name: string;
  nextRunAt: string | null;
  prompt: string;
  repositoryCheckoutId: string | null;
  runAt: string | null;
  scheduleKind: string;
  timeoutMs: number | null;
  timezone: string | null;
  updatedAt: string;
};

export type ScheduledJobRunFragment = {
  createdAt: string;
  id: string;
  scheduledAgentJobId: string;
  status: string;
  trigger: string;
};

export type ListScheduledJobsQueryVariables = Exact<{ [key: string]: never }>;

export type ListScheduledJobsQuery = {
  scheduledAgentJobsAsAgent: Array<{
    allowedCommands: Array<string>;
    approvalState: string;
    createdAt: string;
    createdVia: string;
    cronPattern: string | null;
    driverId: string;
    enabled: boolean;
    id: string;
    intervalMs: number | null;
    lastRunAt: string | null;
    misfirePolicy: string;
    model: string | null;
    name: string;
    nextRunAt: string | null;
    prompt: string;
    repositoryCheckoutId: string | null;
    runAt: string | null;
    scheduleKind: string;
    timeoutMs: number | null;
    timezone: string | null;
    updatedAt: string;
  }>;
};

export type CreateScheduledJobMutationVariables = Exact<{
  input: CreateScheduledAgentJobAsAgentInputType;
}>;

export type CreateScheduledJobMutation = {
  createScheduledAgentJobAsAgent: {
    allowedCommands: Array<string>;
    approvalState: string;
    createdAt: string;
    createdVia: string;
    cronPattern: string | null;
    driverId: string;
    enabled: boolean;
    id: string;
    intervalMs: number | null;
    lastRunAt: string | null;
    misfirePolicy: string;
    model: string | null;
    name: string;
    nextRunAt: string | null;
    prompt: string;
    repositoryCheckoutId: string | null;
    runAt: string | null;
    scheduleKind: string;
    timeoutMs: number | null;
    timezone: string | null;
    updatedAt: string;
  };
};

export type UpdateScheduledJobMutationVariables = Exact<{
  input: UpdateScheduledAgentJobAsAgentInputType;
}>;

export type UpdateScheduledJobMutation = {
  updateScheduledAgentJobAsAgent: {
    allowedCommands: Array<string>;
    approvalState: string;
    createdAt: string;
    createdVia: string;
    cronPattern: string | null;
    driverId: string;
    enabled: boolean;
    id: string;
    intervalMs: number | null;
    lastRunAt: string | null;
    misfirePolicy: string;
    model: string | null;
    name: string;
    nextRunAt: string | null;
    prompt: string;
    repositoryCheckoutId: string | null;
    runAt: string | null;
    scheduleKind: string;
    timeoutMs: number | null;
    timezone: string | null;
    updatedAt: string;
  };
};

export type DeleteScheduledJobMutationVariables = Exact<{
  id: string;
}>;

export type DeleteScheduledJobMutation = {
  deleteScheduledAgentJobAsAgent: boolean;
};

export type RunScheduledJobNowMutationVariables = Exact<{
  id: string;
}>;

export type RunScheduledJobNowMutation = {
  runScheduledAgentJobNowAsAgent: {
    createdAt: string;
    id: string;
    scheduledAgentJobId: string;
    status: string;
    trigger: string;
  };
};

export type SkillAvailabilityRuleFieldsFragment = {
  environment: string | null;
  id: string;
  slugAllow: Array<string>;
  slugDeny: Array<string>;
  tagAllow: Array<string>;
  tagDeny: Array<string>;
};

export type SkillAvailabilityRuleSetFieldsFragment = {
  posture: string;
  rules: Array<{
    environment: string | null;
    id: string;
    slugAllow: Array<string>;
    slugDeny: Array<string>;
    tagAllow: Array<string>;
    tagDeny: Array<string>;
  }>;
};

export type SkillAvailabilityRuleSetQueryVariables = Exact<{
  projectId: string;
}>;

export type SkillAvailabilityRuleSetQuery = {
  skillAvailabilityRuleSet: {
    posture: string;
    rules: Array<{
      environment: string | null;
      id: string;
      slugAllow: Array<string>;
      slugDeny: Array<string>;
      tagAllow: Array<string>;
      tagDeny: Array<string>;
    }>;
  } | null;
};

export type SkillAvailabilityQueryVariables = Exact<{
  projectId?: string | null | undefined;
  environment?: string | null | undefined;
  planId?: string | null | undefined;
  taskId?: string | null | undefined;
  relevantOnly?: boolean | null | undefined;
}>;

export type SkillAvailabilityQuery = {
  skillAvailability: {
    totalCount: number;
    warnings: Array<string>;
    attachedPrompts: Array<{
      content: string;
      filePath: string | null;
      placement: string;
      promptId: string;
      promptType: string;
      ruleId: string;
      title: string;
    }>;
    skills: Array<{
      effectiveDisableModelInvocation: boolean;
      matchedPlanTags: Array<string>;
      planRelevant: boolean;
      provenance: string;
      slug: string;
      staticDisableModelInvocation: boolean | null;
    }>;
  };
};

export type UpsertSkillAvailabilityRuleSetMutationVariables = Exact<{
  projectId: string;
  posture: string;
}>;

export type UpsertSkillAvailabilityRuleSetMutation = {
  upsertSkillAvailabilityRuleSet: {
    posture: string;
    rules: Array<{
      environment: string | null;
      id: string;
      slugAllow: Array<string>;
      slugDeny: Array<string>;
      tagAllow: Array<string>;
      tagDeny: Array<string>;
    }>;
  };
};

export type DeleteSkillAvailabilityRuleSetMutationVariables = Exact<{
  projectId: string;
}>;

export type DeleteSkillAvailabilityRuleSetMutation = {
  deleteSkillAvailabilityRuleSet: boolean;
};

export type AddSkillAvailabilityRuleMutationVariables = Exact<{
  projectId: string;
  input: SkillAvailabilityRuleInput;
}>;

export type AddSkillAvailabilityRuleMutation = {
  addSkillAvailabilityRule: {
    environment: string | null;
    id: string;
    slugAllow: Array<string>;
    slugDeny: Array<string>;
    tagAllow: Array<string>;
    tagDeny: Array<string>;
  };
};

export type UpdateSkillAvailabilityRuleMutationVariables = Exact<{
  ruleId: string;
  input: SkillAvailabilityRuleInput;
}>;

export type UpdateSkillAvailabilityRuleMutation = {
  updateSkillAvailabilityRule: {
    environment: string | null;
    id: string;
    slugAllow: Array<string>;
    slugDeny: Array<string>;
    tagAllow: Array<string>;
    tagDeny: Array<string>;
  };
};

export type RemoveSkillAvailabilityRuleMutationVariables = Exact<{
  ruleId: string;
}>;

export type RemoveSkillAvailabilityRuleMutation = {
  removeSkillAvailabilityRule: boolean;
};

export type SkillTagVocabularyQueryVariables = Exact<{ [key: string]: never }>;

export type SkillTagVocabularyQuery = {
  skillTagVocabulary: {
    totalCount: number;
    tags: Array<{
      createdAt: string;
      id: string;
      tag: string;
      updatedAt: string;
      userId: string;
    }>;
  };
};

export type AddSkillTagMutationVariables = Exact<{
  input: AddSkillTagInput;
}>;

export type AddSkillTagMutation = {
  addSkillTag: {
    createdAt: string;
    id: string;
    tag: string;
    updatedAt: string;
    userId: string;
  };
};

export type RenameSkillTagMutationVariables = Exact<{
  input: RenameSkillTagInput;
}>;

export type RenameSkillTagMutation = {
  renameSkillTag: {
    createdAt: string;
    id: string;
    tag: string;
    updatedAt: string;
    userId: string;
  };
};

export type RemoveSkillTagMutationVariables = Exact<{
  input: RemoveSkillTagInput;
}>;

export type RemoveSkillTagMutation = { removeSkillTag: boolean };

export type RuleApplicationFragment = {
  createdAt: string;
  detailsJson: string | null;
  id: string;
  planId: string;
  ruleId: string;
  state: string;
  taskId: string | null;
  updatedAt: string;
};

export type TagActionRulePreviewFragment = {
  cap: number;
  environment: string | null;
  evaluated: number;
  matchedCount: number;
  specificity: number;
  truncated: boolean;
  matched: Array<{
    id: string;
    projectId: string | null;
    repositoryId: string | null;
    status: string;
    title: string;
  }>;
  nonMatching: Array<{
    failedOnlyOnEnvironment: boolean;
    id: string;
    missingTags: Array<string>;
    projectId: string | null;
    repositoryId: string | null;
    status: string;
    title: string;
    conditions: Array<{
      actual: string | null;
      condition: string;
      expected: string | null;
      passed: boolean;
    }>;
  }>;
};

export type TagActionRulesQueryVariables = Exact<{ [key: string]: never }>;

export type TagActionRulesQuery = {
  tagActionRules: Array<{
    actionPayloadJson: string;
    actionType: string;
    createdAt: string;
    enabled: boolean;
    environment: string | null;
    id: string;
    projectId: string | null;
    repositoryId: string | null;
    status: string | null;
    tagAll: Array<string>;
    title: string;
    updatedAt: string;
    userId: string;
  }>;
};

export type RuleApplicationsQueryVariables = Exact<{
  planId: string;
}>;

export type RuleApplicationsQuery = {
  ruleApplications: Array<{
    createdAt: string;
    detailsJson: string | null;
    id: string;
    planId: string;
    ruleId: string;
    state: string;
    taskId: string | null;
    updatedAt: string;
  }>;
};

export type RuleApplicationsForRuleQueryVariables = Exact<{
  ruleId: string;
}>;

export type RuleApplicationsForRuleQuery = {
  ruleApplicationsForRule: Array<{
    createdAt: string;
    detailsJson: string | null;
    id: string;
    planId: string;
    ruleId: string;
    state: string;
    taskId: string | null;
    updatedAt: string;
  }>;
};

export type PreviewTagActionRuleQueryVariables = Exact<{
  environment?: string | null | undefined;
  input: UpsertTagActionRuleInput;
}>;

export type PreviewTagActionRuleQuery = {
  previewTagActionRule: {
    cap: number;
    environment: string | null;
    evaluated: number;
    matchedCount: number;
    specificity: number;
    truncated: boolean;
    matched: Array<{
      id: string;
      projectId: string | null;
      repositoryId: string | null;
      status: string;
      title: string;
    }>;
    nonMatching: Array<{
      failedOnlyOnEnvironment: boolean;
      id: string;
      missingTags: Array<string>;
      projectId: string | null;
      repositoryId: string | null;
      status: string;
      title: string;
      conditions: Array<{
        actual: string | null;
        condition: string;
        expected: string | null;
        passed: boolean;
      }>;
    }>;
  };
};

export type UpsertTagActionRuleMutationVariables = Exact<{
  input: UpsertTagActionRuleInput;
}>;

export type UpsertTagActionRuleMutation = {
  upsertTagActionRule: {
    actionPayloadJson: string;
    actionType: string;
    createdAt: string;
    enabled: boolean;
    environment: string | null;
    id: string;
    projectId: string | null;
    repositoryId: string | null;
    status: string | null;
    tagAll: Array<string>;
    title: string;
    updatedAt: string;
    userId: string;
  };
};

export type DeleteTagActionRuleMutationVariables = Exact<{
  input: DeleteTagActionRuleInput;
}>;

export type DeleteTagActionRuleMutation = { deleteTagActionRule: boolean };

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

export const AgentConversationFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentConversation' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentConversationObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'metadataJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'modelName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'modelProvider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AgentConversationFragment, unknown>;
export const AgentConversationMessageFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentConversationMessage' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentConversationMessageObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingConfidence' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingModel' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingTier' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolMetadataJson' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AgentConversationMessageFragment, unknown>;
export const AgentCliAuthStatusFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentCliAuthStatus' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentCliAuthStatusObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accountEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'activeCredential' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'apiKeyOverridesSubscription' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'authMethod' } },
          { kind: 'Field', name: { kind: 'Name', value: 'loggedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'organizationName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subscriptionType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'warning' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AgentCliAuthStatusFragment, unknown>;
export const AgentCliOptionFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentCliOption' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentCliOptionObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'auth' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'AgentCliAuthStatus' },
                },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'authState' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'detail' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'capabilities' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'approvals' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'editApprovals' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'imageInput' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'mcpInjection' },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'replaysFullHistory' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'resume' } },
                { kind: 'Field', name: { kind: 'Name', value: 'steering' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'chatCapable' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'label' } },
          { kind: 'Field', name: { kind: 'Name', value: 'models' } },
          { kind: 'Field', name: { kind: 'Name', value: 'version' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentCliAuthStatus' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentCliAuthStatusObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accountEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'activeCredential' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'apiKeyOverridesSubscription' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'authMethod' } },
          { kind: 'Field', name: { kind: 'Name', value: 'loggedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'organizationName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subscriptionType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'warning' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AgentCliOptionFragment, unknown>;
export const BlogPostAdminSummaryFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminSummaryFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BlogPostAdminSummaryFieldsFragment, unknown>;
export const BlogAuthorFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BlogAuthorFragment, unknown>;
export const BlogTagFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BlogTagFragment, unknown>;
export const BlogPostAdminFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BlogPostAdminFieldsFragment, unknown>;
export const BlogAdminPostResultFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAdminPostResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAdminPostResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<BlogAdminPostResultFragment, unknown>;
export const CreateBlogPostResultFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CreateBlogPostResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'CreateBlogPostResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogCoverAltRequiredError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogReferenceNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogSlugConflictError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateBlogPostResultFragment, unknown>;
export const UpdateBlogPostResultFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'UpdateBlogPostResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'UpdateBlogPostResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogCoverAltRequiredError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: {
                kind: 'Name',
                value: 'BlogPostPublishPermissionRequiredError',
              },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostStaleWriteError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'currentUpdatedAt' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogReferenceNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogSlugConflictError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UpdateBlogPostResultFragment, unknown>;
export const SetBlogPostTagsResultFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SetBlogPostTagsResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SetBlogPostTagsResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: {
                kind: 'Name',
                value: 'BlogPostPublishPermissionRequiredError',
              },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogReferenceNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SetBlogPostTagsResultFragment, unknown>;
export const CodeSearchMatchFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CodeSearchMatch' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'CodeSearchMatch' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endLine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'path' } },
          { kind: 'Field', name: { kind: 'Name', value: 'score' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startLine' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CodeSearchMatchFragment, unknown>;
export const EmbeddingsHealthFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'EmbeddingsHealth' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'EmbeddingsHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'coverage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'embedded' } },
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'stale' } },
                { kind: 'Field', name: { kind: 'Name', value: 'table' } },
                { kind: 'Field', name: { kind: 'Name', value: 'total' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'detail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'dims' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueDepth' } },
          { kind: 'Field', name: { kind: 'Name', value: 'staleCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<EmbeddingsHealthFragment, unknown>;
export const UserEnvFileHealthFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'UserEnvFileHealth' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'UserEnvFileHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'endpoint' } },
          { kind: 'Field', name: { kind: 'Name', value: 'token' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UserEnvFileHealthFragment, unknown>;
export const ServerHealthWithEmbeddingsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ServerHealthWithEmbeddings' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ServerHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'api' } },
          { kind: 'Field', name: { kind: 'Name', value: 'database' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'embeddings' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'EmbeddingsHealth' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'redis' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'userEnvFile' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'UserEnvFileHealth' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'websocket' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'EmbeddingsHealth' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'EmbeddingsHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'coverage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'embedded' } },
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'stale' } },
                { kind: 'Field', name: { kind: 'Name', value: 'table' } },
                { kind: 'Field', name: { kind: 'Name', value: 'total' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'detail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'dims' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueDepth' } },
          { kind: 'Field', name: { kind: 'Name', value: 'staleCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'UserEnvFileHealth' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'UserEnvFileHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'endpoint' } },
          { kind: 'Field', name: { kind: 'Name', value: 'token' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ServerHealthWithEmbeddingsFragment, unknown>;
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
export const GitTextDraftFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'GitTextDraft' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'GitTextDraftObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branchName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'commitMessage' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pullRequestBody' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pullRequestTitle' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GitTextDraftFragment, unknown>;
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
export const ProjectPlanFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProjectPlan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ProjectPlanFragment, unknown>;
export const McpProjectSummaryFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'McpProjectSummary' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ProjectObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isFavorite' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'plans' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositories' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'normalizedRemoteUrl' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<McpProjectSummaryFragment, unknown>;
export const ScheduledJobFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ScheduledJob' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ScheduledAgentJobObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'allowedCommands' } },
          { kind: 'Field', name: { kind: 'Name', value: 'approvalState' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdVia' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cronPattern' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driverId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'intervalMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'misfirePolicy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'nextRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'prompt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositoryCheckoutId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'runAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduleKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timeoutMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timezone' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ScheduledJobFragment, unknown>;
export const ScheduledJobRunFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ScheduledJobRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ScheduledAgentJobRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'scheduledAgentJobId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'trigger' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ScheduledJobRunFragment, unknown>;
export const SkillAvailabilityRuleFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugDeny' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagDeny' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SkillAvailabilityRuleFieldsFragment, unknown>;
export const SkillAvailabilityRuleSetFieldsFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleSetFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleSetObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'posture' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'rules' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugDeny' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagDeny' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SkillAvailabilityRuleSetFieldsFragment, unknown>;
export const RuleApplicationFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'RuleApplication' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'RuleApplicationObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'detailsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ruleId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RuleApplicationFragment, unknown>;
export const TagActionRulePreviewFragmentDoc = {
  kind: 'Document',
  definitions: [
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'TagActionRulePreview' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TagActionRulePreviewObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'cap' } },
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'evaluated' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'matched' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'repositoryId' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'matchedCount' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'nonMatching' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'conditions' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'actual' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'condition' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'expected' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'passed' },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'failedOnlyOnEnvironment' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'missingTags' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'repositoryId' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'specificity' } },
          { kind: 'Field', name: { kind: 'Name', value: 'truncated' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TagActionRulePreviewFragment, unknown>;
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
export const GetAgentConversationDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getAgentConversation' },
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
            name: { kind: 'Name', value: 'getAgentConversation' },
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
                  name: { kind: 'Name', value: 'AgentConversation' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentConversation' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentConversationObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'metadataJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'modelName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'modelProvider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetAgentConversationQuery,
  GetAgentConversationQueryVariables
>;
export const GetAgentConversationMessagesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getAgentConversationMessages' },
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
                value: 'GetAgentConversationMessagesInput',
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
            name: { kind: 'Name', value: 'getAgentConversationMessages' },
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
                        name: {
                          kind: 'Name',
                          value: 'AgentConversationMessage',
                        },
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
      name: { kind: 'Name', value: 'AgentConversationMessage' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentConversationMessageObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'conversationId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'role' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingConfidence' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingModel' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingReason' } },
          { kind: 'Field', name: { kind: 'Name', value: 'routingTier' } },
          { kind: 'Field', name: { kind: 'Name', value: 'sortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'toolMetadataJson' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetAgentConversationMessagesQuery,
  GetAgentConversationMessagesQueryVariables
>;
export const ListAgentConversationsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'listAgentConversations' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'input' },
          },
          type: {
            kind: 'NamedType',
            name: { kind: 'Name', value: 'ListAgentConversationsInput' },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'listAgentConversations' },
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
                        name: { kind: 'Name', value: 'AgentConversation' },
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
      name: { kind: 'Name', value: 'AgentConversation' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentConversationObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'metadataJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'modelName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'modelProvider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ListAgentConversationsQuery,
  ListAgentConversationsQueryVariables
>;
export const DiscoverAgentClisDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'discoverAgentClis' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'discoverAgentClis' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'agents' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'AgentCliOption' },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'scannedAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentCliAuthStatus' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentCliAuthStatusObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'accountEmail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'activeCredential' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'apiKeyOverridesSubscription' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'authMethod' } },
          { kind: 'Field', name: { kind: 'Name', value: 'loggedIn' } },
          { kind: 'Field', name: { kind: 'Name', value: 'organizationName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'subscriptionType' } },
          { kind: 'Field', name: { kind: 'Name', value: 'warning' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'AgentCliOption' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'AgentCliOptionObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'auth' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'AgentCliAuthStatus' },
                },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'authState' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'detail' } },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'capabilities' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'approvals' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'editApprovals' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'imageInput' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'mcpInjection' },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'replaysFullHistory' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'resume' } },
                { kind: 'Field', name: { kind: 'Name', value: 'steering' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'chatCapable' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driver' } },
          { kind: 'Field', name: { kind: 'Name', value: 'label' } },
          { kind: 'Field', name: { kind: 'Name', value: 'models' } },
          { kind: 'Field', name: { kind: 'Name', value: 'version' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DiscoverAgentClisQuery,
  DiscoverAgentClisQueryVariables
>;
export const ListBlogPostsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ListBlogPosts' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'after' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'first' },
          },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'Int' } },
          },
          defaultValue: { kind: 'IntValue', value: '10' },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'search' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'state' },
          },
          type: {
            kind: 'ListType',
            type: {
              kind: 'NonNullType',
              type: {
                kind: 'NamedType',
                name: { kind: 'Name', value: 'BlogPostState' },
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
            name: { kind: 'Name', value: 'blogAdminPosts' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'after' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'after' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'first' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'first' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'search' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'search' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'state' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'state' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'endCursor' } },
                { kind: 'Field', name: { kind: 'Name', value: 'hasNextPage' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'items' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: {
                          kind: 'Name',
                          value: 'BlogPostAdminSummaryFields',
                        },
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
      name: { kind: 'Name', value: 'BlogPostAdminSummaryFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ListBlogPostsQuery, ListBlogPostsQueryVariables>;
export const GetBlogPostDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'GetBlogPost' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'id' } },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'slug' } },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'blogAdminPost' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'id' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'id' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'slug' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'slug' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAdminPostResult' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAdminPostResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAdminPostResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GetBlogPostQuery, GetBlogPostQueryVariables>;
export const ListBlogTagsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ListBlogTags' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'blogAdminTags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ListBlogTagsQuery, ListBlogTagsQueryVariables>;
export const ListBlogAuthorsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ListBlogAuthors' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'blogAdminAuthors' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ListBlogAuthorsQuery,
  ListBlogAuthorsQueryVariables
>;
export const CreateBlogPostDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateBlogPost' },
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
              name: { kind: 'Name', value: 'CreateBlogPostInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createBlogPost' },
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
                  name: { kind: 'Name', value: 'CreateBlogPostResult' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'CreateBlogPostResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'CreateBlogPostResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogCoverAltRequiredError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogReferenceNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogSlugConflictError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateBlogPostMutation,
  CreateBlogPostMutationVariables
>;
export const UpdateBlogPostDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateBlogPost' },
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
              name: { kind: 'Name', value: 'UpdateBlogPostInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateBlogPost' },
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
                  name: { kind: 'Name', value: 'UpdateBlogPostResult' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'UpdateBlogPostResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'UpdateBlogPostResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogCoverAltRequiredError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: {
                kind: 'Name',
                value: 'BlogPostPublishPermissionRequiredError',
              },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostStaleWriteError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'currentUpdatedAt' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogReferenceNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogSlugConflictError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateBlogPostMutation,
  UpdateBlogPostMutationVariables
>;
export const SetBlogPostTagsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'SetBlogPostTags' },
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
              name: { kind: 'Name', value: 'SetBlogPostTagsInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'setBlogPostTags' },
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
                  name: { kind: 'Name', value: 'SetBlogPostTagsResult' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogAuthor' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogAuthorObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'avatarUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'bio' } },
          { kind: 'Field', name: { kind: 'Name', value: 'displayName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogTag' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogTagObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'BlogPostAdminFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'BlogPostAdminObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'author' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogAuthor' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'bodyMarkdown' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageAlt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'coverImageUrl' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'excerpt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastEditedBy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'publishedAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoDescription' } },
          { kind: 'Field', name: { kind: 'Name', value: 'seoTitle' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tags' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogTag' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SetBlogPostTagsResult' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SetBlogPostTagsResult' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: '__typename' } },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostAdminObject' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'BlogPostAdminFields' },
                },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogPostNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: {
                kind: 'Name',
                value: 'BlogPostPublishPermissionRequiredError',
              },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
          {
            kind: 'InlineFragment',
            typeCondition: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'BlogReferenceNotFoundError' },
            },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'key' } },
                { kind: 'Field', name: { kind: 'Name', value: 'message' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SetBlogPostTagsMutation,
  SetBlogPostTagsMutationVariables
>;
export const SearchCodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SearchCode' },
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
              name: { kind: 'Name', value: 'CodeSemanticSearchInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'codeSemanticSearch' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'available' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'matches' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'FragmentSpread',
                        name: { kind: 'Name', value: 'CodeSearchMatch' },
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
      name: { kind: 'Name', value: 'CodeSearchMatch' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'CodeSearchMatch' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'content' } },
          { kind: 'Field', name: { kind: 'Name', value: 'endLine' } },
          { kind: 'Field', name: { kind: 'Name', value: 'path' } },
          { kind: 'Field', name: { kind: 'Name', value: 'score' } },
          { kind: 'Field', name: { kind: 'Name', value: 'startLine' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SearchCodeQuery, SearchCodeQueryVariables>;
export const GetServerHealthWithEmbeddingsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'getServerHealthWithEmbeddings' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'serverHealth' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'ServerHealthWithEmbeddings' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'EmbeddingsHealth' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'EmbeddingsHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'coverage' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'embedded' } },
                { kind: 'Field', name: { kind: 'Name', value: 'entity' } },
                { kind: 'Field', name: { kind: 'Name', value: 'stale' } },
                { kind: 'Field', name: { kind: 'Name', value: 'table' } },
                { kind: 'Field', name: { kind: 'Name', value: 'total' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'detail' } },
          { kind: 'Field', name: { kind: 'Name', value: 'dims' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'provider' } },
          { kind: 'Field', name: { kind: 'Name', value: 'queueDepth' } },
          { kind: 'Field', name: { kind: 'Name', value: 'staleCount' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'UserEnvFileHealth' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'UserEnvFileHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'endpoint' } },
          { kind: 'Field', name: { kind: 'Name', value: 'token' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ServerHealthWithEmbeddings' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ServerHealthObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'api' } },
          { kind: 'Field', name: { kind: 'Name', value: 'database' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'embeddings' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'EmbeddingsHealth' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'redis' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'userEnvFile' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'UserEnvFileHealth' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'websocket' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  GetServerHealthWithEmbeddingsQuery,
  GetServerHealthWithEmbeddingsQueryVariables
>;
export const GitTextDraftDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'gitTextDraft' },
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
              name: { kind: 'Name', value: 'GitTextDraftInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'gitTextDraft' },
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
                  name: { kind: 'Name', value: 'GitTextDraft' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'GitTextDraft' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'GitTextDraftObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'branchName' } },
          { kind: 'Field', name: { kind: 'Name', value: 'commitMessage' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pullRequestBody' } },
          { kind: 'Field', name: { kind: 'Name', value: 'pullRequestTitle' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<GitTextDraftQuery, GitTextDraftQueryVariables>;
export const DiscoverLocalModelsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'discoverLocalModels' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'discoverLocalModels' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'endpoints' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'baseUrl' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'host' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'models' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'port' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'provider' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'visionModels' },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'scannedAt' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'scannedHosts' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DiscoverLocalModelsQuery,
  DiscoverLocalModelsQueryVariables
>;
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
export const ViewerOAuthScopesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ViewerOAuthScopes' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'viewerOAuthScopes' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ViewerOAuthScopesQuery,
  ViewerOAuthScopesQueryVariables
>;
export const DeletePlanOutputDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'deletePlanOutput' },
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
              name: { kind: 'Name', value: 'DeletePlanOutputInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deletePlanOutput' },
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
                  name: { kind: 'Name', value: 'deletedCount' },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeletePlanOutputMutation,
  DeletePlanOutputMutationVariables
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
export const AddPlanTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddPlanTag' },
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
              name: { kind: 'Name', value: 'AddPlanTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addPlanTag' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'confidence' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'dimension' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AddPlanTagMutation, AddPlanTagMutationVariables>;
export const RemovePlanTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemovePlanTag' },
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
              name: { kind: 'Name', value: 'RemovePlanTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'removePlanTag' },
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
  RemovePlanTagMutation,
  RemovePlanTagMutationVariables
>;
export const AddProjectTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddProjectTag' },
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
              name: { kind: 'Name', value: 'AddProjectTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addProjectTag' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'confidence' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'dimension' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AddProjectTagMutation,
  AddProjectTagMutationVariables
>;
export const RemoveProjectTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemoveProjectTag' },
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
              name: { kind: 'Name', value: 'RemoveProjectTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'removeProjectTag' },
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
  RemoveProjectTagMutation,
  RemoveProjectTagMutationVariables
>;
export const AddTaskTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddTaskTag' },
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
              name: { kind: 'Name', value: 'AddTaskTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addTaskTag' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'confidence' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'dimension' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
                { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AddTaskTagMutation, AddTaskTagMutationVariables>;
export const RemoveTaskTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemoveTaskTag' },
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
              name: { kind: 'Name', value: 'RemoveTaskTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'removeTaskTag' },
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
  RemoveTaskTagMutation,
  RemoveTaskTagMutationVariables
>;
export const AddProjectSkillTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddProjectSkillTag' },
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
              name: { kind: 'Name', value: 'AddProjectSkillTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addProjectSkillTag' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'description' } },
                { kind: 'Field', name: { kind: 'Name', value: 'orphanedAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
                { kind: 'Field', name: { kind: 'Name', value: 'source' } },
                { kind: 'Field', name: { kind: 'Name', value: 'sourceUrl' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'staticDisableModelInvocation' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'tags' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AddProjectSkillTagMutation,
  AddProjectSkillTagMutationVariables
>;
export const RemoveProjectSkillTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemoveProjectSkillTag' },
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
              name: { kind: 'Name', value: 'RemoveProjectSkillTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'removeProjectSkillTag' },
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
  RemoveProjectSkillTagMutation,
  RemoveProjectSkillTagMutationVariables
>;
export const AddPlanToProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddPlanToProject' },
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
              name: { kind: 'Name', value: 'AddPlanToProjectInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addPlanToProject' },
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
                  name: { kind: 'Name', value: 'ProjectPlan' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProjectPlan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AddPlanToProjectMutation,
  AddPlanToProjectMutationVariables
>;
export const ProjectPlansDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ProjectPlans' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'projectId' },
          },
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
            name: { kind: 'Name', value: 'projectPlans' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'projectId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'projectId' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'ProjectPlan' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProjectPlan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ProjectPlansQuery, ProjectPlansQueryVariables>;
export const RemovePlanFromProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemovePlanFromProject' },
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
              name: { kind: 'Name', value: 'RemovePlanFromProjectInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'removePlanFromProject' },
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
                  name: { kind: 'Name', value: 'ProjectPlan' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProjectPlan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RemovePlanFromProjectMutation,
  RemovePlanFromProjectMutationVariables
>;
export const ReorderProjectPlansDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ReorderProjectPlans' },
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
              name: { kind: 'Name', value: 'ReorderProjectPlansInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reorderProjectPlans' },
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
                  name: { kind: 'Name', value: 'ProjectPlan' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ProjectPlan' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'PlanObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'projectSortOrder' } },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'title' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ReorderProjectPlansMutation,
  ReorderProjectPlansMutationVariables
>;
export const LinkProjectRepositoryDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'LinkProjectRepository' },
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
              name: { kind: 'Name', value: 'LinkProjectRepositoryInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'linkProjectRepository' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'repositoryId' },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  LinkProjectRepositoryMutation,
  LinkProjectRepositoryMutationVariables
>;
export const UnlinkProjectRepositoryDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UnlinkProjectRepository' },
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
              name: { kind: 'Name', value: 'UnlinkProjectRepositoryInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'unlinkProjectRepository' },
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
  UnlinkProjectRepositoryMutation,
  UnlinkProjectRepositoryMutationVariables
>;
export const McpListProjectsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'McpListProjects' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'projects' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'McpProjectSummary' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'McpProjectSummary' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ProjectObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isFavorite' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'plans' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositories' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'normalizedRemoteUrl' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  McpListProjectsQuery,
  McpListProjectsQueryVariables
>;
export const McpGetProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'McpGetProject' },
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
            name: { kind: 'Name', value: 'project' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'McpProjectSummary' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'McpProjectSummary' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ProjectObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isFavorite' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'plans' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositories' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'normalizedRemoteUrl' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<McpGetProjectQuery, McpGetProjectQueryVariables>;
export const McpCreateProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'McpCreateProject' },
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
              name: { kind: 'Name', value: 'CreateProjectInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'createProject' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'McpProjectSummary' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'McpProjectSummary' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ProjectObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isFavorite' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'plans' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositories' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'normalizedRemoteUrl' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  McpCreateProjectMutation,
  McpCreateProjectMutationVariables
>;
export const McpUpdateProjectDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'McpUpdateProject' },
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
              name: { kind: 'Name', value: 'UpdateProjectInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateProject' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'McpProjectSummary' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'McpProjectSummary' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ProjectObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'description' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'isFavorite' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'plans' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
              ],
            },
          },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositories' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'name' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'normalizedRemoteUrl' },
                },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  McpUpdateProjectMutation,
  McpUpdateProjectMutationVariables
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
export const ListScheduledJobsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'ListScheduledJobs' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'scheduledAgentJobsAsAgent' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'ScheduledJob' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ScheduledJob' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ScheduledAgentJobObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'allowedCommands' } },
          { kind: 'Field', name: { kind: 'Name', value: 'approvalState' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdVia' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cronPattern' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driverId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'intervalMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'misfirePolicy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'nextRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'prompt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositoryCheckoutId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'runAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduleKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timeoutMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timezone' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ListScheduledJobsQuery,
  ListScheduledJobsQueryVariables
>;
export const CreateScheduledJobDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'CreateScheduledJob' },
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
                value: 'CreateScheduledAgentJobAsAgentInputType',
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
            name: { kind: 'Name', value: 'createScheduledAgentJobAsAgent' },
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
                  name: { kind: 'Name', value: 'ScheduledJob' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ScheduledJob' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ScheduledAgentJobObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'allowedCommands' } },
          { kind: 'Field', name: { kind: 'Name', value: 'approvalState' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdVia' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cronPattern' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driverId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'intervalMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'misfirePolicy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'nextRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'prompt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositoryCheckoutId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'runAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduleKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timeoutMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timezone' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateScheduledJobMutation,
  CreateScheduledJobMutationVariables
>;
export const UpdateScheduledJobDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateScheduledJob' },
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
                value: 'UpdateScheduledAgentJobAsAgentInputType',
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
            name: { kind: 'Name', value: 'updateScheduledAgentJobAsAgent' },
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
                  name: { kind: 'Name', value: 'ScheduledJob' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ScheduledJob' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ScheduledAgentJobObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'allowedCommands' } },
          { kind: 'Field', name: { kind: 'Name', value: 'approvalState' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'createdVia' } },
          { kind: 'Field', name: { kind: 'Name', value: 'cronPattern' } },
          { kind: 'Field', name: { kind: 'Name', value: 'driverId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'intervalMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'lastRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'misfirePolicy' } },
          { kind: 'Field', name: { kind: 'Name', value: 'model' } },
          { kind: 'Field', name: { kind: 'Name', value: 'name' } },
          { kind: 'Field', name: { kind: 'Name', value: 'nextRunAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'prompt' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'repositoryCheckoutId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'runAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'scheduleKind' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timeoutMs' } },
          { kind: 'Field', name: { kind: 'Name', value: 'timezone' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateScheduledJobMutation,
  UpdateScheduledJobMutationVariables
>;
export const DeleteScheduledJobDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeleteScheduledJob' },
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
            name: { kind: 'Name', value: 'deleteScheduledAgentJobAsAgent' },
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
} as unknown as DocumentNode<
  DeleteScheduledJobMutation,
  DeleteScheduledJobMutationVariables
>;
export const RunScheduledJobNowDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RunScheduledJobNow' },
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
            name: { kind: 'Name', value: 'runScheduledAgentJobNowAsAgent' },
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
                  name: { kind: 'Name', value: 'ScheduledJobRun' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'ScheduledJobRun' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'ScheduledAgentJobRunObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'scheduledAgentJobId' },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'status' } },
          { kind: 'Field', name: { kind: 'Name', value: 'trigger' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RunScheduledJobNowMutation,
  RunScheduledJobNowMutationVariables
>;
export const SkillAvailabilityRuleSetDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleSet' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'projectId' },
          },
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
            name: { kind: 'Name', value: 'skillAvailabilityRuleSet' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'projectId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'projectId' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: {
                    kind: 'Name',
                    value: 'SkillAvailabilityRuleSetFields',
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
      name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugDeny' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagDeny' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleSetFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleSetObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'posture' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'rules' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SkillAvailabilityRuleSetQuery,
  SkillAvailabilityRuleSetQueryVariables
>;
export const SkillAvailabilityDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SkillAvailability' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'projectId' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'environment' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'planId' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'taskId' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'relevantOnly' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'Boolean' } },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'skillAvailability' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'projectId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'projectId' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'environment' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'environment' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'planId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'planId' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'taskId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'taskId' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'relevantOnly' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'relevantOnly' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'attachedPrompts' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'content' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'filePath' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'placement' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'promptId' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'promptType' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'ruleId' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'title' } },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'skills' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: {
                          kind: 'Name',
                          value: 'effectiveDisableModelInvocation',
                        },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'matchedPlanTags' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'planRelevant' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'provenance' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
                      {
                        kind: 'Field',
                        name: {
                          kind: 'Name',
                          value: 'staticDisableModelInvocation',
                        },
                      },
                    ],
                  },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'totalCount' } },
                { kind: 'Field', name: { kind: 'Name', value: 'warnings' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SkillAvailabilityQuery,
  SkillAvailabilityQueryVariables
>;
export const UpsertSkillAvailabilityRuleSetDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpsertSkillAvailabilityRuleSet' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'projectId' },
          },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'posture' },
          },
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
            name: { kind: 'Name', value: 'upsertSkillAvailabilityRuleSet' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'projectId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'projectId' },
                },
              },
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'posture' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'posture' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: {
                    kind: 'Name',
                    value: 'SkillAvailabilityRuleSetFields',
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
      name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugDeny' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagDeny' } },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleSetFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleSetObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'posture' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'rules' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpsertSkillAvailabilityRuleSetMutation,
  UpsertSkillAvailabilityRuleSetMutationVariables
>;
export const DeleteSkillAvailabilityRuleSetDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeleteSkillAvailabilityRuleSet' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'projectId' },
          },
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
            name: { kind: 'Name', value: 'deleteSkillAvailabilityRuleSet' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'projectId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'projectId' },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteSkillAvailabilityRuleSetMutation,
  DeleteSkillAvailabilityRuleSetMutationVariables
>;
export const AddSkillAvailabilityRuleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddSkillAvailabilityRule' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'projectId' },
          },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
          },
        },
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
              name: { kind: 'Name', value: 'SkillAvailabilityRuleInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addSkillAvailabilityRule' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'projectId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'projectId' },
                },
              },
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
                  name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugDeny' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagDeny' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AddSkillAvailabilityRuleMutation,
  AddSkillAvailabilityRuleMutationVariables
>;
export const UpdateSkillAvailabilityRuleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpdateSkillAvailabilityRule' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'ruleId' },
          },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'ID' } },
          },
        },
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
              name: { kind: 'Name', value: 'SkillAvailabilityRuleInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'updateSkillAvailabilityRule' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'ruleId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'ruleId' },
                },
              },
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
                  name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'SkillAvailabilityRuleFields' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'SkillAvailabilityRuleObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'slugDeny' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagAllow' } },
          { kind: 'Field', name: { kind: 'Name', value: 'tagDeny' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateSkillAvailabilityRuleMutation,
  UpdateSkillAvailabilityRuleMutationVariables
>;
export const RemoveSkillAvailabilityRuleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemoveSkillAvailabilityRule' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'ruleId' },
          },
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
            name: { kind: 'Name', value: 'removeSkillAvailabilityRule' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'ruleId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'ruleId' },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RemoveSkillAvailabilityRuleMutation,
  RemoveSkillAvailabilityRuleMutationVariables
>;
export const SkillTagVocabularyDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'SkillTagVocabulary' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'skillTagVocabulary' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'tags' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'createdAt' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                      { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'updatedAt' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'userId' },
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
  ],
} as unknown as DocumentNode<
  SkillTagVocabularyQuery,
  SkillTagVocabularyQueryVariables
>;
export const AddSkillTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddSkillTag' },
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
              name: { kind: 'Name', value: 'AddSkillTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addSkillTag' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AddSkillTagMutation, AddSkillTagMutationVariables>;
export const RenameSkillTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RenameSkillTag' },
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
              name: { kind: 'Name', value: 'RenameSkillTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'renameSkillTag' },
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
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tag' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RenameSkillTagMutation,
  RenameSkillTagMutationVariables
>;
export const RemoveSkillTagDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'RemoveSkillTag' },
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
              name: { kind: 'Name', value: 'RemoveSkillTagInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'removeSkillTag' },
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
  RemoveSkillTagMutation,
  RemoveSkillTagMutationVariables
>;
export const TagActionRulesDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'TagActionRules' },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'tagActionRules' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'actionPayloadJson' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'actionType' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'repositoryId' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tagAll' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TagActionRulesQuery, TagActionRulesQueryVariables>;
export const RuleApplicationsDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'RuleApplications' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'planId' },
          },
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
            name: { kind: 'Name', value: 'ruleApplications' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'planId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'planId' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'RuleApplication' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'RuleApplication' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'RuleApplicationObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'detailsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ruleId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RuleApplicationsQuery,
  RuleApplicationsQueryVariables
>;
export const RuleApplicationsForRuleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'RuleApplicationsForRule' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'ruleId' },
          },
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
            name: { kind: 'Name', value: 'ruleApplicationsForRule' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'ruleId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'ruleId' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'FragmentSpread',
                  name: { kind: 'Name', value: 'RuleApplication' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'RuleApplication' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'RuleApplicationObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
          { kind: 'Field', name: { kind: 'Name', value: 'detailsJson' } },
          { kind: 'Field', name: { kind: 'Name', value: 'id' } },
          { kind: 'Field', name: { kind: 'Name', value: 'planId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'ruleId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'state' } },
          { kind: 'Field', name: { kind: 'Name', value: 'taskId' } },
          { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RuleApplicationsForRuleQuery,
  RuleApplicationsForRuleQueryVariables
>;
export const PreviewTagActionRuleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'PreviewTagActionRule' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'environment' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
        },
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
              name: { kind: 'Name', value: 'UpsertTagActionRuleInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'previewTagActionRule' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'environment' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'environment' },
                },
              },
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
                  name: { kind: 'Name', value: 'TagActionRulePreview' },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: 'FragmentDefinition',
      name: { kind: 'Name', value: 'TagActionRulePreview' },
      typeCondition: {
        kind: 'NamedType',
        name: { kind: 'Name', value: 'TagActionRulePreviewObject' },
      },
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          { kind: 'Field', name: { kind: 'Name', value: 'cap' } },
          { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
          { kind: 'Field', name: { kind: 'Name', value: 'evaluated' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'matched' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'repositoryId' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'matchedCount' } },
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'nonMatching' },
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'conditions' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'actual' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'condition' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'expected' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'passed' },
                      },
                    ],
                  },
                },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'failedOnlyOnEnvironment' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'missingTags' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'repositoryId' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
              ],
            },
          },
          { kind: 'Field', name: { kind: 'Name', value: 'specificity' } },
          { kind: 'Field', name: { kind: 'Name', value: 'truncated' } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PreviewTagActionRuleQuery,
  PreviewTagActionRuleQueryVariables
>;
export const UpsertTagActionRuleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'UpsertTagActionRule' },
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
              name: { kind: 'Name', value: 'UpsertTagActionRuleInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'upsertTagActionRule' },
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
                  name: { kind: 'Name', value: 'actionPayloadJson' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'actionType' } },
                { kind: 'Field', name: { kind: 'Name', value: 'createdAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'enabled' } },
                { kind: 'Field', name: { kind: 'Name', value: 'environment' } },
                { kind: 'Field', name: { kind: 'Name', value: 'id' } },
                { kind: 'Field', name: { kind: 'Name', value: 'projectId' } },
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'repositoryId' },
                },
                { kind: 'Field', name: { kind: 'Name', value: 'status' } },
                { kind: 'Field', name: { kind: 'Name', value: 'tagAll' } },
                { kind: 'Field', name: { kind: 'Name', value: 'title' } },
                { kind: 'Field', name: { kind: 'Name', value: 'updatedAt' } },
                { kind: 'Field', name: { kind: 'Name', value: 'userId' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpsertTagActionRuleMutation,
  UpsertTagActionRuleMutationVariables
>;
export const DeleteTagActionRuleDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeleteTagActionRule' },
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
              name: { kind: 'Name', value: 'DeleteTagActionRuleInput' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deleteTagActionRule' },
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
  DeleteTagActionRuleMutation,
  DeleteTagActionRuleMutationVariables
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
