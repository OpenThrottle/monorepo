import { TASK_STATUS } from '@openthrottle/nestjs-repositories-server';

/** @description Queue name for task→plan promotion jobs. */
export const TASK_PROMOTION_QUEUE_NAME = 'task-promotion';

/** @description Job name: promote one task into a new plan. */
export const TASK_PROMOTION_PROMOTE_JOB_NAME = 'promote';

/** @description Worker concurrency: promotions are rare, multi-step DB transactions. */
export const TASK_PROMOTION_WORKER_CONCURRENCY = 1;

/** @description Status the source task is moved to once promoted (terminal). */
export const PROMOTED_TASK_STATUS = TASK_STATUS.PROMOTED;

/**
 * @description Tag stamped on a source task after it is promoted. Still written alongside
 * {@link PROMOTED_TASK_STATUS} for one release: tasks promoted before the PROMOTED
 * status existed are SKIPPED + this tag, so promotion guards accept status OR tag.
 */
export const PROMOTED_TAG = 'promoted';

/** @description Title of the single runnable task seeded on a freshly promoted plan. */
export const SEED_TASK_TITLE = 'Break down and scope this plan';

/** @description tool_name recorded on the work session that captures a promotion. */
export const PROMOTION_SESSION_TOOL_NAME = 'task-promotion';
