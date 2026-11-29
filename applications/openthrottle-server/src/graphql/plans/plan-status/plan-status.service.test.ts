import { createMock } from '@golevelup/ts-vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { LoggerService } from '@openthrottle/nestjs-modules';
import type { PlanRunsRepository } from '@openthrottle/nestjs-repositories-server';
import type {
  Plan,
  PlansRepository,
  TasksRepository,
} from '@openthrottle/nestjs-repositories-server';
import { Task } from '@openthrottle/nestjs-repositories-server';
import {
  createPlanRunsRepositoryMock,
  createPlansRepositoryMock,
  createTasksRepositoryMock,
  planRunsFactory,
} from '@openthrottle/nestjs-repositories-server/testing';
import { asMock } from '@openthrottle/nestjs-testing';
import type { Queue } from 'bullmq';
import type { DataSource, EntityManager } from 'typeorm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { NotificationsService } from '../../../notifications/notifications.service.ts';
import type { PlanCancelChannelService } from '../../../queues/plans/cancel-channel/cancel-channel.service.ts';
import { RUN_PLAN_ORCHESTRATOR_JOB_NAME } from '../../../queues/plans/plans.constants.ts';
import { PLANS_QUEUE_NAME } from '../../../queues/plans/plans.constants.ts';
import type { RunPlanJobData } from '../../../queues/plans/plans.types.ts';
import type { PlanRunCancellationService } from '../../../queues/plans/run-cancellation/run-cancellation.service.ts';
import { WORK_LEDGER_CAPTURE_FAILED_MARKER } from '../../work-ledger/work-ledger.constants.ts';
import type { WorkLedgerCaptureService } from '../../work-ledger/work-ledger-capture/work-ledger-capture.service.ts';
import { PlanStatusService } from './plan-status.service.ts';
import type { StatusChangeActor } from './plan-status.types.ts';

const IN_PROGRESS_TRANSITION_FORBIDDEN_MESSAGE = `Cannot transition to IN_PROGRESS: only PENDING, QUEUED, SCHEDULED, or already IN_PROGRESS plans may enter this state.`;

const mockPlan = createMock<Plan>({
  id: '80864bba-630a-451d-bfd2-4b25ec202381',
  status: 'PENDING',
  title: 'Test plan',
});

/** @description A generic request-principal actor for tests that only need attribution to be well-formed. */
const testActor: StatusChangeActor = { actorKind: 'user', actorSub: 'user-1' };

describe('PlanStatusService', () => {
  const mockGetJobs = vi.fn().mockResolvedValue([]);
  const mockGetJob = vi.fn().mockResolvedValue(undefined);
  const mockPlansQueue = createMock<Queue<RunPlanJobData, void>>({
    getJob: mockGetJob,
    getJobs: mockGetJobs,
  });

  // applyBulkTaskStatusChange (behind updateMatchingTasksAndEmitStatusChanged) selects the plan's
  // matching tasks under a pessimistic write lock (mockTaskSelectGetMany drives which rows are
  // "affected", and each row's own status is captured as `from`), then updates them by id
  // (mockTaskUpdateExecute), all inside its own manager.transaction.
  const mockTaskSelectGetMany = vi.fn().mockResolvedValue([]);
  const mockTaskUpdateExecute = vi
    .fn()
    .mockResolvedValue({ affected: 0, generatedMaps: [], raw: [] });
  const mockTaskUpdateQueryBuilder = {
    andWhere: vi.fn().mockReturnThis(),
    execute: mockTaskUpdateExecute,
    getMany: mockTaskSelectGetMany,
    returning: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    setLock: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
  };
  const mockTaskFind = vi.fn().mockResolvedValue([]);
  // The one task repository a transaction's manager hands out: `find` serves the COMPLETED guard,
  // `createQueryBuilder` the bulk status update.
  const taskRepo = {
    createQueryBuilder: vi.fn(() => mockTaskUpdateQueryBuilder),
    find: mockTaskFind,
  };

  const repo = {
    findOne: vi.fn(),
    manager: {
      transaction: vi.fn(),
    },
    save: vi.fn(),
    update: vi.fn().mockResolvedValue(undefined),
  };

  const mockEmitTaskStatusChanged = vi.fn();
  const mockEmitPlanStatusChanged = vi.fn();
  const mockNotificationsService = createMock<NotificationsService>({
    emitPlanStatusChanged: mockEmitPlanStatusChanged,
    emitTaskStatusChanged: mockEmitTaskStatusChanged,
  });

  const mockPlanRunCancellationAbort = vi.fn().mockReturnValue(false);
  const mockPublishCancel = vi.fn().mockResolvedValue(undefined);
  // The stamped run, read back so cancelRun can tell a run that polls the cancel
  // marker from one that has no loop to poll it. Defaults to a supervised run so
  // every pre-existing case keeps asserting today's behaviour.
  // The plan_runs half of cancelling a SCHEDULED run: number of SCHEDULED rows settled CANCELLED.
  // The plan's SCHEDULED rows (read before the queue removal) and the run-scoped settle.
  // D7: the SCHEDULED runs cancelled when a plan leaves SCHEDULED.
  const planRunsRepository = createPlanRunsRepositoryMock();
  const mockPlansRepository = createPlansRepositoryMock();
  const mockTasksRepository = createTasksRepositoryMock();
  const mockHasRemainingTasks = mockTasksRepository.hasRemainingTasks;
  const mockDataSource = asMock<DataSource>({
    transaction: repo.manager.transaction,
  });

  const mockLoggerWarn = vi.fn();
  const mockLoggerError = vi.fn();
  const mockLogger = createMock<LoggerService>({
    error: mockLoggerError,
    warn: mockLoggerWarn,
  });
  const mockRecordStatusChange = vi.fn().mockResolvedValue(undefined);
  const mockResolveSessionId = vi.fn().mockResolvedValue('session-1');
  const mockWorkLedgerCapture = createMock<WorkLedgerCaptureService>({
    recordStatusChange: mockRecordStatusChange,
    resolveSessionId: mockResolveSessionId,
  });
  const manager = createMock<EntityManager>({
    getRepository: vi.fn((entity: unknown) => {
      if (entity === Task) return taskRepo;
      return repo;
    }),
  });

  const service = new PlanStatusService(
    mockDataSource,
    mockLogger,
    mockNotificationsService,
    createMock<PlanCancelChannelService>({
      publishCancel: mockPublishCancel,
    }),
    createMock<PlanRunCancellationService>({
      abort: mockPlanRunCancellationAbort,
    }),
    createMock<PlanRunsRepository>(planRunsRepository),
    asMock<PlansRepository>(mockPlansRepository),
    asMock<TasksRepository>(mockTasksRepository),
    mockWorkLedgerCapture,
    mockPlansQueue,
  );

  beforeEach(() => {
    repo.findOne.mockReset();
    mockPlansRepository.findOne.mockImplementation(async (options) => {
      return repo.findOne(options);
    });
    repo.save.mockReset();
    repo.update.mockReset();
    repo.update.mockResolvedValue(undefined);
    repo.manager.transaction.mockReset();
    // Mirrors the DataSource transaction: Plan → `repo`, Task → `taskRepo`.
    repo.manager.transaction.mockImplementation(
      async (
        cb: (manager: {
          getRepository: (entity?: unknown) => unknown;
        }) => unknown,
      ) =>
        cb({
          getRepository: (entity?: unknown) => {
            if (entity === Task) return taskRepo;
            return repo;
          },
        }),
    );
    mockTaskFind.mockReset();
    mockTaskFind.mockResolvedValue([]);
    mockGetJobs.mockReset();
    mockGetJobs.mockResolvedValue([]);
    mockPlanRunCancellationAbort.mockReturnValue(false);
    mockPublishCancel.mockClear();
    mockPublishCancel.mockResolvedValue(undefined);
    planRunsRepository.stampCancelRequested.mockClear();
    planRunsRepository.stampCancelRequested.mockResolvedValue(null);
    planRunsRepository.findRunById.mockClear();
    planRunsRepository.findRunById.mockResolvedValue(
      planRunsFactory.build({ heartbeatExpected: true }),
    );
    planRunsRepository.settleScheduledRunsCancelled
      .mockReset()
      .mockResolvedValue(0);
    planRunsRepository.settleQueuedRunsCancelledByJobIds
      .mockReset()
      .mockResolvedValue(0);
    planRunsRepository.findScheduledByPlanId.mockReset().mockResolvedValue([]);
    planRunsRepository.hasUnsettledRun.mockReset().mockResolvedValue(false);
    planRunsRepository.settleScheduledRunCancelled
      .mockReset()
      .mockResolvedValue(true);
    planRunsRepository.cancelScheduledRunsForPlan
      .mockReset()
      .mockResolvedValue([]);
    mockGetJob.mockReset().mockResolvedValue(undefined);
    mockEmitTaskStatusChanged.mockClear();
    mockTaskSelectGetMany.mockReset().mockResolvedValue([]);
    mockTaskUpdateExecute.mockResolvedValue({
      affected: 0,
      generatedMaps: [],
      raw: [],
    });
    mockTaskUpdateQueryBuilder.set.mockClear();
    mockLoggerWarn.mockClear();
    mockLoggerError.mockClear();
    mockRecordStatusChange.mockReset();
    mockRecordStatusChange.mockResolvedValue(undefined);
    mockResolveSessionId.mockReset();
    mockResolveSessionId.mockResolvedValue('session-1');
    mockHasRemainingTasks.mockReset();
    mockHasRemainingTasks.mockResolvedValue(false);
  });

  describe('isInProgressBlocked', () => {
    test('true when COMPLETED plan requests IN_PROGRESS', () => {
      expect(service.isInProgressBlocked('COMPLETED', 'IN_PROGRESS')).toBe(
        true,
      );
    });

    test('false when PENDING plan requests IN_PROGRESS', () => {
      expect(service.isInProgressBlocked('PENDING', 'IN_PROGRESS')).toBe(false);
    });

    test('false when no status is requested', () => {
      expect(service.isInProgressBlocked('COMPLETED', null)).toBe(false);
      expect(service.isInProgressBlocked('COMPLETED', undefined)).toBe(false);
    });
  });

  describe('resolveStatusChange', () => {
    test('returns the next status for PENDING → IN_PROGRESS', () => {
      expect(service.resolveStatusChange('PENDING', 'in_progress')).toEqual({
        nextStatus: 'IN_PROGRESS',
      });
    });

    test('returns null for a forbidden COMPLETED → IN_PROGRESS', () => {
      expect(
        service.resolveStatusChange('COMPLETED', 'IN_PROGRESS'),
      ).toBeNull();
    });

    test('returns null for an idempotent same-status change', () => {
      expect(
        service.resolveStatusChange('IN_PROGRESS', 'IN_PROGRESS'),
      ).toBeNull();
    });

    test('returns the next status for a normal change', () => {
      expect(service.resolveStatusChange('PENDING', 'completed')).toEqual({
        nextStatus: 'COMPLETED',
      });
    });
  });

  describe('applyStatusChange', () => {
    const baseParams = {
      actorKind: 'user',
      actorSub: 'user-1',
      captureFailureIsFatal: true,
      throwOnForbiddenInProgress: false,
    };

    test('a valid transition mutates the entity and captures a status_change with the correct from/to', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'PENDING' };

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'COMPLETED',
      });

      expect(result).toEqual({
        applied: true,
        cancelledScheduledRunIds: [],
        fromStatus: 'PENDING',
        toStatus: 'COMPLETED',
      });
      expect(entity.status).toBe('COMPLETED');
      expect(entity.completedAt).toBeInstanceOf(Date);
      expect(mockRecordStatusChange).toHaveBeenCalledWith(manager, {
        actorKind: 'user',
        actorSub: 'user-1',
        entity: 'plan',
        from: 'PENDING',
        id: mockPlan.id,
        planId: mockPlan.id,
        taskId: null,
        to: 'COMPLETED',
      });
    });

    test('a BLOCKED plan may move to QUEUED (the explicit re-enqueue after a human unblocks it)', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'BLOCKED' };

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'QUEUED',
      });

      expect(result).toEqual({
        applied: true,
        cancelledScheduledRunIds: [],
        fromStatus: 'BLOCKED',
        toStatus: 'QUEUED',
      });
      expect(entity.status).toBe('QUEUED');
    });

    test('a no-op transition (current === requested) captures nothing', async () => {
      const entity = { ...mockPlan, status: 'COMPLETED' };

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'completed',
      });

      expect(result).toEqual({ applied: false });
      expect(entity.status).toBe('COMPLETED');
      expect(mockRecordStatusChange).not.toHaveBeenCalled();
    });

    test('a forbidden IN_PROGRESS transition silently no-ops when throwOnForbiddenInProgress is false', async () => {
      const entity = { ...mockPlan, status: 'COMPLETED' };

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'IN_PROGRESS',
        throwOnForbiddenInProgress: false,
      });

      expect(result).toEqual({ applied: false });
      expect(entity.status).toBe('COMPLETED');
      expect(mockRecordStatusChange).not.toHaveBeenCalled();
    });

    test('a forbidden IN_PROGRESS transition throws when throwOnForbiddenInProgress is true', async () => {
      const entity = { ...mockPlan, status: 'COMPLETED' };

      await expect(
        service.applyStatusChange(manager, {
          ...baseParams,
          entity,
          requestedStatus: 'IN_PROGRESS',
          throwOnForbiddenInProgress: true,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(entity.status).toBe('COMPLETED');
      expect(mockRecordStatusChange).not.toHaveBeenCalled();
    });

    test('a capture failure is fatal when captureFailureIsFatal is true', async () => {
      const entity = { ...mockPlan, status: 'PENDING' };
      mockRecordStatusChange.mockRejectedValue(new Error('ledger down'));

      await expect(
        service.applyStatusChange(manager, {
          ...baseParams,
          captureFailureIsFatal: true,
          entity,
          requestedStatus: 'COMPLETED',
        }),
      ).rejects.toThrow('ledger down');
      // The entity was mutated before the capture attempt; the caller's transaction
      // (which this rejection propagates into) is what actually rolls that back.
      expect(entity.status).toBe('COMPLETED');
    });

    test('a capture failure is non-fatal when captureFailureIsFatal is false: logs and still applies', async () => {
      const entity = { ...mockPlan, status: 'PENDING' };
      mockRecordStatusChange.mockRejectedValue(new Error('ledger down'));

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        captureFailureIsFatal: false,
        entity,
        requestedStatus: 'COMPLETED',
      });

      expect(result).toEqual({
        applied: true,
        cancelledScheduledRunIds: [],
        fromStatus: 'PENDING',
        toStatus: 'COMPLETED',
      });
      expect(entity.status).toBe('COMPLETED');
      expect(mockLoggerError).toHaveBeenCalledTimes(1);
      expect(mockLoggerWarn).not.toHaveBeenCalled();
    });

    test('the non-fatal capture failure log carries the greppable marker, plan id, from and to', async () => {
      const entity = { ...mockPlan, status: 'IN_PROGRESS' };
      mockRecordStatusChange.mockRejectedValue(new Error('ledger down'));

      await service.applyStatusChange(manager, {
        ...baseParams,
        captureFailureIsFatal: false,
        entity,
        requestedStatus: 'PENDING',
      });

      // An alert can only match these lines if the marker is a fixed, unpunctuated token and
      // the three facts needed to reconstruct the missing row are all present.
      expect(mockLoggerError).toHaveBeenCalledTimes(1);

      const [message, context] = mockLoggerError.mock.calls[0] ?? [];

      expect(message).toContain(WORK_LEDGER_CAPTURE_FAILED_MARKER);
      expect(message).toContain(`id=${mockPlan.id}`);
      expect(message).toContain('from=IN_PROGRESS');
      expect(message).toContain('to=PENDING');
      expect(context).toBe('PlanStatusService');
    });

    test('COMPLETED is refused with a BLOCKED task when throwOnForbiddenInProgress is true', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'IN_PROGRESS' };
      mockTaskFind.mockResolvedValue([
        { id: 'task-blocked-1', status: 'BLOCKED' },
      ]);

      let caught: unknown;
      try {
        await service.applyStatusChange(manager, {
          ...baseParams,
          entity,
          requestedStatus: 'COMPLETED',
          throwOnForbiddenInProgress: true,
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(BadRequestException);
      expect(String(caught)).toContain('task-blocked-1 (BLOCKED)');
      expect(String(caught)).toContain(
        'Set the plan to BLOCKED instead when any task is BLOCKED',
      );
      expect(entity.status).toBe('IN_PROGRESS');
      expect(mockRecordStatusChange).not.toHaveBeenCalled();
    });

    test('COMPLETED is refused with a PENDING task when throwOnForbiddenInProgress is true', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'IN_PROGRESS' };
      mockTaskFind.mockResolvedValue([
        { id: 'task-pending-1', status: 'PENDING' },
      ]);

      await expect(
        service.applyStatusChange(manager, {
          ...baseParams,
          entity,
          requestedStatus: 'COMPLETED',
          throwOnForbiddenInProgress: true,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(entity.status).toBe('IN_PROGRESS');
      expect(mockRecordStatusChange).not.toHaveBeenCalled();
    });

    test('COMPLETED soft-no-ops and logs when tasks remain and throwOnForbiddenInProgress is false', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'IN_PROGRESS' };
      mockTaskFind.mockResolvedValue([
        { id: 'task-blocked-1', status: 'BLOCKED' },
      ]);

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'COMPLETED',
        throwOnForbiddenInProgress: false,
      });

      expect(result).toEqual({ applied: false });
      expect(entity.status).toBe('IN_PROGRESS');
      expect(mockRecordStatusChange).not.toHaveBeenCalled();
      expect(mockLoggerWarn).toHaveBeenCalledTimes(1);
      expect(String(mockLoggerWarn.mock.calls[0]?.[0])).toContain(
        'task-blocked-1',
      );
    });

    test('COMPLETED is allowed when every task is COMPLETED/SKIPPED/CANCELED/PROMOTED', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'IN_PROGRESS' };
      // The guard queries only REMAINING_TASK_STATUSES; terminal tasks are not returned.
      mockTaskFind.mockResolvedValue([]);

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'COMPLETED',
        throwOnForbiddenInProgress: true,
      });

      expect(result).toEqual({
        applied: true,
        cancelledScheduledRunIds: [],
        fromStatus: 'IN_PROGRESS',
        toStatus: 'COMPLETED',
      });
      expect(entity.status).toBe('COMPLETED');
    });

    test('COMPLETED is allowed on a plan with zero tasks', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'PENDING' };
      mockTaskFind.mockResolvedValue([]);

      const result = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'COMPLETED',
        throwOnForbiddenInProgress: true,
      });

      expect(result).toEqual({
        applied: true,
        cancelledScheduledRunIds: [],
        fromStatus: 'PENDING',
        toStatus: 'COMPLETED',
      });
      expect(mockTaskFind).toHaveBeenCalled();
    });

    test('BLOCKED and CANCELED writes are unaffected by unresolved tasks', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'IN_PROGRESS' };
      mockTaskFind.mockResolvedValue([
        { id: 'task-pending-1', status: 'PENDING' },
      ]);

      const blocked = await service.applyStatusChange(manager, {
        ...baseParams,
        entity,
        requestedStatus: 'BLOCKED',
        throwOnForbiddenInProgress: true,
      });

      expect(blocked).toEqual({
        applied: true,
        cancelledScheduledRunIds: [],
        fromStatus: 'IN_PROGRESS',
        toStatus: 'BLOCKED',
      });
      expect(mockTaskFind).not.toHaveBeenCalled();

      const canceledEntity = {
        ...mockPlan,
        completedAt: null,
        status: 'IN_PROGRESS',
      };
      const canceled = await service.applyStatusChange(manager, {
        ...baseParams,
        entity: canceledEntity,
        requestedStatus: 'CANCELED',
        throwOnForbiddenInProgress: true,
      });

      expect(canceled).toEqual({
        applied: true,
        cancelledScheduledRunIds: [],
        fromStatus: 'IN_PROGRESS',
        toStatus: 'CANCELED',
      });
    });
  });

  describe('applyStatusChange leaving SCHEDULED (D7)', () => {
    const params = {
      actorKind: 'user',
      actorSub: 'user-1',
      captureFailureIsFatal: true,
      throwOnForbiddenInProgress: true,
    };

    test.each(['COMPLETED', 'PENDING', 'CANCELED', 'IN_PROGRESS'])(
      'SCHEDULED -> %s cancels the scheduled run in the same transaction and removes its job',
      async (requestedStatus) => {
        const remove = vi.fn().mockResolvedValue(undefined);
        mockGetJob.mockResolvedValue({ remove });
        planRunsRepository.cancelScheduledRunsForPlan.mockResolvedValue([
          { bullmqJobId: 'scheduled-plan-run-abc', id: 'run-scheduled' },
        ]);
        const entity = { ...mockPlan, completedAt: null, status: 'SCHEDULED' };

        const result = await service.applyStatusChange(manager, {
          ...params,
          entity,
          requestedStatus,
        });

        expect(result).toEqual({
          applied: true,
          cancelledScheduledRunIds: ['run-scheduled'],
          fromStatus: 'SCHEDULED',
          toStatus: requestedStatus,
        });
        expect(
          planRunsRepository.cancelScheduledRunsForPlan,
        ).toHaveBeenCalledWith(mockPlan.id, manager);
        expect(mockGetJob).toHaveBeenCalledWith('scheduled-plan-run-abc');
        expect(remove).toHaveBeenCalledOnce();
      },
    );

    test('a job that cannot be removed is logged, not thrown (it no-ops when it fires)', async () => {
      mockGetJob.mockResolvedValue({
        remove: vi.fn().mockRejectedValue(new Error('locked')),
      });
      planRunsRepository.cancelScheduledRunsForPlan.mockResolvedValue([
        { bullmqJobId: 'scheduled-plan-run-abc', id: 'run-scheduled' },
      ]);
      const entity = { ...mockPlan, completedAt: null, status: 'SCHEDULED' };

      await expect(
        service.applyStatusChange(manager, {
          ...params,
          entity,
          requestedStatus: 'PENDING',
        }),
      ).resolves.toMatchObject({ applied: true });
      expect(mockLoggerWarn).toHaveBeenCalled();
    });

    test('a plan that is not SCHEDULED never looks for scheduled runs', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'PENDING' };

      await service.applyStatusChange(manager, {
        ...params,
        entity,
        requestedStatus: 'BLOCKED',
      });

      expect(
        planRunsRepository.cancelScheduledRunsForPlan,
      ).not.toHaveBeenCalled();
    });
  });

  describe('assertNotManualScheduled (D1)', () => {
    test('rejects a manual SCHEDULED write', () => {
      expect(() => {
        service.assertNotManualScheduled('PENDING', 'scheduled');
      }).toThrow(BadRequestException);
    });

    test('lets an echoed SCHEDULED on an already SCHEDULED plan, other statuses and no status through', () => {
      expect(() => {
        service.assertNotManualScheduled('SCHEDULED', 'SCHEDULED');
        service.assertNotManualScheduled('PENDING', 'COMPLETED');
        service.assertNotManualScheduled('PENDING', null);
      }).not.toThrow();
    });

    test('setStatus rejects SCHEDULED without writing', async () => {
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });

      await expect(
        service.setStatus(mockPlan.id, 'SCHEDULED', testActor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('setStatus', () => {
    test('persists and returns the updated plan', async () => {
      const planToUpdate = {
        ...mockPlan,
        completedAt: null,
        status: 'PENDING',
      };
      const saved = {
        ...planToUpdate,
        completedAt: new Date('2026-07-10T12:00:00.000Z'),
        status: 'COMPLETED',
      };
      repo.findOne.mockResolvedValue(planToUpdate);
      repo.save.mockResolvedValue(saved);

      const result = await service.setStatus(
        mockPlan.id,
        'COMPLETED',
        testActor,
      );

      expect(result?.status).toBe('COMPLETED');
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          completedAt: expect.any(Date),
          id: mockPlan.id,
          status: 'COMPLETED',
        }),
      );
    });

    test('stamps completedAt when transitioning into COMPLETED', async () => {
      const planToUpdate = {
        ...mockPlan,
        completedAt: null,
        status: 'IN_PROGRESS',
      };
      repo.findOne.mockResolvedValue(planToUpdate);
      repo.save.mockImplementation(async (e) => e);

      await service.setStatus(mockPlan.id, 'COMPLETED', testActor);

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          completedAt: expect.any(Date),
          status: 'COMPLETED',
        }),
      );
    });

    test('does not overwrite completedAt on idempotent COMPLETED status', async () => {
      const existingCompletedAt = new Date('2026-06-01T08:00:00.000Z');
      repo.findOne.mockResolvedValue({
        ...mockPlan,
        completedAt: existingCompletedAt,
        status: 'COMPLETED',
      });

      const result = await service.setStatus(
        mockPlan.id,
        'completed',
        testActor,
      );

      expect(result?.completedAt).toBe(existingCompletedAt);
      expect(repo.save).not.toHaveBeenCalled();
    });

    test('clears completedAt when leaving COMPLETED', async () => {
      const existingCompletedAt = new Date('2026-06-01T08:00:00.000Z');
      const planToUpdate = {
        ...mockPlan,
        completedAt: existingCompletedAt,
        status: 'COMPLETED',
      };
      repo.findOne.mockResolvedValue(planToUpdate);
      repo.save.mockImplementation(async (e) => e);

      // PENDING is allowed from COMPLETED via setStatus (IN_PROGRESS is not).
      await service.setStatus(mockPlan.id, 'PENDING', testActor);

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          completedAt: null,
          status: 'PENDING',
        }),
      );
    });

    test('normalizes the requested status to uppercase', async () => {
      const planToUpdate = { ...mockPlan, status: 'pending' };
      repo.findOne.mockResolvedValue(planToUpdate);
      repo.save.mockImplementation(async (e) => e);

      const result = await service.setStatus(
        mockPlan.id,
        'in_progress',
        testActor,
      );

      expect(result?.status).toBe('IN_PROGRESS');
    });

    test('transitions QUEUED to IN_PROGRESS', async () => {
      const queued = { ...mockPlan, status: 'QUEUED' };
      repo.findOne.mockResolvedValue(queued);
      repo.save.mockImplementation(async (e) => e);

      const result = await service.setStatus(
        mockPlan.id,
        'IN_PROGRESS',
        testActor,
      );

      expect(result?.status).toBe('IN_PROGRESS');
    });

    test('throws when a COMPLETED plan requests IN_PROGRESS', async () => {
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'COMPLETED' });

      await expect(
        service.setStatus(mockPlan.id, 'IN_PROGRESS', testActor),
      ).rejects.toMatchObject({
        message: IN_PROGRESS_TRANSITION_FORBIDDEN_MESSAGE,
      });
      expect(repo.save).not.toHaveBeenCalled();
    });

    test('returns the plan unchanged (no save) for an idempotent status', async () => {
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'COMPLETED' });

      const result = await service.setStatus(
        mockPlan.id,
        'completed',
        testActor,
      );

      expect(result?.status).toBe('COMPLETED');
      expect(repo.save).not.toHaveBeenCalled();
    });

    test('returns null when the plan does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      const result = await service.setStatus(
        'missing-id',
        'COMPLETED',
        testActor,
      );

      expect(result).toBeNull();
      expect(repo.save).not.toHaveBeenCalled();
    });

    test('captures a status_change with the correct from/to (newly routed through applyStatusChange)', async () => {
      const planToUpdate = {
        ...mockPlan,
        completedAt: null,
        status: 'PENDING',
      };
      repo.findOne.mockResolvedValue(planToUpdate);
      repo.save.mockImplementation(async (e) => e);

      await service.setStatus(mockPlan.id, 'IN_PROGRESS', testActor);

      expect(mockRecordStatusChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          actorKind: testActor.actorKind,
          actorSub: testActor.actorSub,
          entity: 'plan',
          from: 'PENDING',
          to: 'IN_PROGRESS',
        }),
      );
    });

    test('a capture failure still fails the mutation (user-facing paths keep the coupling)', async () => {
      // The counterpart to the sweeper's log-and-continue: here the user sees the error and
      // retries, so nothing is silently unrecorded. Widening non-fatal capture to this path
      // would reintroduce exactly the defect this service exists to close.
      const planToUpdate = {
        ...mockPlan,
        completedAt: null,
        status: 'PENDING',
      };
      repo.findOne.mockResolvedValue(planToUpdate);
      repo.save.mockImplementation(async (e) => e);
      mockRecordStatusChange.mockRejectedValue(new Error('ledger down'));

      await expect(
        service.setStatus(mockPlan.id, 'COMPLETED', testActor),
      ).rejects.toThrow('ledger down');

      expect(mockLoggerError).not.toHaveBeenCalled();
    });
  });

  describe('writeGuardedStatus', () => {
    test('applies and persists when the freshly-locked row matches guardCurrentStatus', async () => {
      const entity = { ...mockPlan, completedAt: null, status: 'IN_PROGRESS' };
      repo.findOne.mockResolvedValue(entity);
      repo.save.mockImplementation(async (e) => e);

      const applied = await service.writeGuardedStatus(mockPlan.id, {
        actorKind: testActor.actorKind,
        actorSub: testActor.actorSub,
        captureFailureIsFatal: true,
        guardCurrentStatus: 'IN_PROGRESS',
        requestedStatus: 'PENDING',
        throwOnForbiddenInProgress: false,
      });

      expect(applied).toBe(true);
      expect(repo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          lock: { mode: 'pessimistic_write' },
          where: { id: mockPlan.id },
        }),
      );
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'PENDING' }),
      );
      expect(mockRecordStatusChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ from: 'IN_PROGRESS', to: 'PENDING' }),
      );
    });

    test('skips the write when the freshly-locked row no longer matches guardCurrentStatus', async () => {
      // The row lock's own fresh read is the real guard — this simulates another writer having
      // already moved the plan off IN_PROGRESS between the caller's earlier check and this call.
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'COMPLETED' });

      const applied = await service.writeGuardedStatus(mockPlan.id, {
        actorKind: testActor.actorKind,
        actorSub: testActor.actorSub,
        captureFailureIsFatal: true,
        guardCurrentStatus: 'IN_PROGRESS',
        requestedStatus: 'PENDING',
        throwOnForbiddenInProgress: false,
      });

      expect(applied).toBe(false);
      expect(repo.save).not.toHaveBeenCalled();
      expect(mockRecordStatusChange).not.toHaveBeenCalled();
    });

    test('accepts a set of guard statuses', async () => {
      repo.findOne.mockResolvedValue({
        ...mockPlan,
        completedAt: null,
        status: 'QUEUED',
      });
      repo.save.mockImplementation(async (e) => e);

      const applied = await service.writeGuardedStatus(mockPlan.id, {
        actorKind: testActor.actorKind,
        actorSub: testActor.actorSub,
        captureFailureIsFatal: true,
        guardCurrentStatus: ['PENDING', 'QUEUED'],
        requestedStatus: 'COMPLETED',
        throwOnForbiddenInProgress: false,
      });

      expect(applied).toBe(true);
    });

    test('returns false when the plan does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      const applied = await service.writeGuardedStatus(mockPlan.id, {
        actorKind: testActor.actorKind,
        actorSub: testActor.actorSub,
        captureFailureIsFatal: true,
        guardCurrentStatus: undefined,
        requestedStatus: 'PENDING',
        throwOnForbiddenInProgress: false,
      });

      expect(applied).toBe(false);
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('promoteParentPlanToInProgress', () => {
    test('promotes a PENDING plan and captures a status_change', async () => {
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });
      repo.save.mockImplementation(async (e) => e);

      const promoted = await service.promoteParentPlanToInProgress(
        mockPlan.id,
        testActor,
        false,
      );

      expect(promoted).toBe(true);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'IN_PROGRESS' }),
      );
      expect(mockRecordStatusChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ from: 'PENDING', to: 'IN_PROGRESS' }),
      );
    });

    test('does not resurrect a CANCELED plan to IN_PROGRESS (tightens the old ad hoc guard)', async () => {
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'CANCELED' });

      const promoted = await service.promoteParentPlanToInProgress(
        mockPlan.id,
        testActor,
        false,
      );

      expect(promoted).toBe(false);
      expect(repo.save).not.toHaveBeenCalled();
    });

    test('a capture failure is non-fatal when captureFailureIsFatal is false: the row still commits', async () => {
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });
      repo.save.mockImplementation(async (e) => e);
      mockRecordStatusChange.mockRejectedValueOnce(new Error('ledger down'));

      const promoted = await service.promoteParentPlanToInProgress(
        mockPlan.id,
        { actorKind: undefined, actorSub: undefined },
        false,
      );

      expect(promoted).toBe(true);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'IN_PROGRESS' }),
      );
    });
  });

  describe('completeParentPlanIfTasksDone', () => {
    test('completes an IN_PROGRESS plan with no remaining tasks and captures a status_change', async () => {
      mockHasRemainingTasks.mockResolvedValue(false);
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });
      repo.save.mockImplementation(async (e) => e);

      const completed = await service.completeParentPlanIfTasksDone(
        mockPlan.id,
        testActor,
      );

      expect(completed).toBe(true);
      expect(mockHasRemainingTasks).toHaveBeenCalledWith(mockPlan.id);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'COMPLETED' }),
      );
      expect(mockRecordStatusChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ from: 'IN_PROGRESS', to: 'COMPLETED' }),
      );
    });

    test('does not complete while tasks remain (never reaches the plan row)', async () => {
      mockHasRemainingTasks.mockResolvedValue(true);

      const completed = await service.completeParentPlanIfTasksDone(
        mockPlan.id,
        testActor,
      );

      expect(completed).toBe(false);
      expect(repo.findOne).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });

    test.each(['CANCELED', 'BACKLOG', 'BLOCKED', 'COMPLETED'])(
      'does not complete a %s plan (never resurrected)',
      async (status) => {
        mockHasRemainingTasks.mockResolvedValue(false);
        planRunsRepository.hasUnsettledRun.mockResolvedValue(false);
        repo.findOne.mockResolvedValue({ ...mockPlan, status });

        const completed = await service.completeParentPlanIfTasksDone(
          mockPlan.id,
          testActor,
        );

        expect(completed).toBe(false);
        expect(repo.save).not.toHaveBeenCalled();
      },
    );

    test.each(['PENDING', 'QUEUED'])(
      'completes a %s plan with no remaining tasks and no unsettled run',
      async (status) => {
        mockHasRemainingTasks.mockResolvedValue(false);
        planRunsRepository.hasUnsettledRun.mockResolvedValue(false);
        repo.findOne.mockResolvedValue({ ...mockPlan, status });
        repo.save.mockImplementation(async (e) => e);

        const completed = await service.completeParentPlanIfTasksDone(
          mockPlan.id,
          testActor,
        );

        expect(completed).toBe(true);
        expect(repo.save).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'COMPLETED' }),
        );
        expect(mockRecordStatusChange).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ from: status, to: 'COMPLETED' }),
        );
      },
    );

    test.each(['PENDING', 'QUEUED'])(
      'does not complete a %s plan that has an active run',
      async (status) => {
        mockHasRemainingTasks.mockResolvedValue(false);
        planRunsRepository.hasUnsettledRun.mockResolvedValue(true);
        repo.findOne.mockResolvedValue({ ...mockPlan, status });

        const completed = await service.completeParentPlanIfTasksDone(
          mockPlan.id,
          testActor,
        );

        expect(completed).toBe(false);
        expect(repo.save).not.toHaveBeenCalled();
      },
    );

    test.each(['PENDING', 'QUEUED'])(
      'does not complete a %s plan that has a SCHEDULED run pending',
      async (status) => {
        mockHasRemainingTasks.mockResolvedValue(false);
        planRunsRepository.hasUnsettledRun.mockResolvedValue(true);
        repo.findOne.mockResolvedValue({ ...mockPlan, status });

        const completed = await service.completeParentPlanIfTasksDone(
          mockPlan.id,
          testActor,
        );

        expect(completed).toBe(false);
        expect(repo.save).not.toHaveBeenCalled();
      },
    );

    test('still completes an IN_PROGRESS plan that has an active run (interactive loop)', async () => {
      mockHasRemainingTasks.mockResolvedValue(false);
      planRunsRepository.hasUnsettledRun.mockResolvedValue(true);
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });
      repo.save.mockImplementation(async (e) => e);

      const completed = await service.completeParentPlanIfTasksDone(
        mockPlan.id,
        testActor,
      );

      expect(completed).toBe(true);
    });
  });

  describe('reconcileAfterScheduledRunSettled', () => {
    test('closes the plan and emits the status change when the auto-close applies', async () => {
      vi.spyOn(service, 'completeParentPlanIfTasksDone').mockResolvedValueOnce(
        true,
      );

      const closed = await service.reconcileAfterScheduledRunSettled(
        mockPlan.id,
        testActor,
      );

      expect(closed).toBe(true);
      expect(service.completeParentPlanIfTasksDone).toHaveBeenCalledWith(
        mockPlan.id,
        testActor,
      );
      expect(mockEmitPlanStatusChanged).toHaveBeenCalledWith({
        planId: mockPlan.id,
        status: 'COMPLETED',
      });
    });

    test('swallows a reconcile failure: the settled run stays settled', async () => {
      vi.spyOn(service, 'completeParentPlanIfTasksDone').mockRejectedValueOnce(
        new Error('db down'),
      );

      await expect(
        service.reconcileAfterScheduledRunSettled(mockPlan.id, testActor),
      ).resolves.toBe(false);
    });
  });

  describe('completeParentPlanIfTasksDone on a SCHEDULED plan (D7)', () => {
    test('completes it and cancels its scheduled run', async () => {
      mockHasRemainingTasks.mockResolvedValue(false);
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'SCHEDULED' });
      repo.save.mockImplementation(async (e) => e);
      planRunsRepository.cancelScheduledRunsForPlan.mockResolvedValue([
        { bullmqJobId: null, id: 'run-scheduled' },
      ]);

      expect(
        await service.completeParentPlanIfTasksDone(mockPlan.id, testActor),
      ).toBe(true);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'COMPLETED' }),
      );
      expect(
        planRunsRepository.cancelScheduledRunsForPlan,
      ).toHaveBeenCalledOnce();
    });
  });

  describe('releaseScheduledPlan (D4)', () => {
    const release = (): Promise<boolean> => {
      return service.releaseScheduledPlan(manager, {
        ...testActor,
        captureFailureIsFatal: false,
        planId: mockPlan.id,
      });
    };

    test('moves a SCHEDULED plan to PENDING under a write lock and records the change', async () => {
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'SCHEDULED' });

      expect(await release()).toBe(true);
      expect(repo.findOne).toHaveBeenCalledWith({
        lock: { mode: 'pessimistic_write' },
        where: { id: mockPlan.id },
      });
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'PENDING' }),
      );
      expect(mockRecordStatusChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ from: 'SCHEDULED', to: 'PENDING' }),
      );
    });

    test.each(['PENDING', 'QUEUED', 'IN_PROGRESS', 'COMPLETED'])(
      'leaves a %s plan alone',
      async (status) => {
        repo.findOne.mockResolvedValue({ ...mockPlan, status });

        expect(await release()).toBe(false);
        expect(repo.save).not.toHaveBeenCalled();
      },
    );
  });

  describe('cancelRun', () => {
    beforeEach(() => {
      // Baseline: the plan still has open tasks, so settling a scheduled run never auto-closes it.
      // The tests that exercise the post-settle reconcile say otherwise explicitly.
      mockHasRemainingTasks.mockResolvedValue(true);
    });

    test('throws NotFoundException when the plan does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.cancelRun('missing-id', null, testActor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    test('returns NO_ACTIVE_RUN when there is no job and the plan is not cancelable', async () => {
      // A PENDING plan has no live run; cancel is a no-op and must not stamp/publish.
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });
      mockGetJobs.mockResolvedValue([]);

      const result = await service.cancelRun(mockPlan.id, null, testActor);

      expect(result.noMatchingJob).toBe(true);
      expect(result.outcome).toBe('NO_ACTIVE_RUN');
      expect(result.cancelRequested).toBe(false);
      expect(result.planStatusAfter).toBeNull();
      expect(result.signaledActiveRunToStop).toBe(false);
      expect(planRunsRepository.stampCancelRequested).not.toHaveBeenCalled();
      expect(mockPublishCancel).not.toHaveBeenCalled();
    });

    test('signals an active (IN_PROGRESS) run cross-process and reports RUN_STOPPING', async () => {
      // No local controller and no removable job, but the plan is executing: the durable marker +
      // pub/sub reach a run owned by another process/host (the cross-process guarantee).
      repo.findOne
        .mockResolvedValueOnce({ ...mockPlan, status: 'IN_PROGRESS' })
        .mockResolvedValueOnce({ ...mockPlan, status: 'PENDING' });
      mockGetJobs.mockResolvedValue([]);
      mockPlanRunCancellationAbort.mockReturnValue(false);
      planRunsRepository.stampCancelRequested.mockResolvedValue('run-1');

      const result = await service.cancelRun(mockPlan.id, 'user-42', testActor);

      expect(planRunsRepository.stampCancelRequested).toHaveBeenCalledWith(
        mockPlan.id,
        'user-42',
      );
      expect(mockPublishCancel).toHaveBeenCalledWith(mockPlan.id);
      expect(result.cancelRequested).toBe(true);
      expect(result.outcome).toBe('RUN_STOPPING');
      expect(result.planStatusAfter).toBe('PENDING');
    });

    test('reports RUN_STOPPING when the local controller aborts (same process)', async () => {
      repo.findOne
        .mockResolvedValueOnce({ ...mockPlan, status: 'IN_PROGRESS' })
        .mockResolvedValueOnce({ ...mockPlan, status: 'PENDING' });
      mockGetJobs.mockResolvedValue([]);
      mockPlanRunCancellationAbort.mockReturnValue(true);
      planRunsRepository.stampCancelRequested.mockResolvedValue('run-1');

      const result = await service.cancelRun(mockPlan.id, null, testActor);

      expect(result.signaledActiveRunToStop).toBe(true);
      expect(result.outcome).toBe('RUN_STOPPING');
    });

    test('an unsupervised run yields CANCELLATION_REQUESTED and never resets the plan', async () => {
      // The regression guard. A run whose owner has no timer also has no iteration
      // boundary at which to poll the marker, so RUN_STOPPING would be a claim the
      // server cannot back: it resets the plan and its QUEUED tasks to PENDING while
      // the agent keeps working and later writes COMPLETED over the reset. The stamp
      // is still made and still published — it is a request, not a stop.
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });
      mockGetJobs.mockResolvedValue([]);
      mockPlanRunCancellationAbort.mockReturnValue(false);
      planRunsRepository.stampCancelRequested.mockResolvedValue(
        'run-interactive',
      );
      planRunsRepository.findRunById.mockResolvedValue(
        planRunsFactory.build({
          heartbeatExpected: false,
        }),
      );

      const result = await service.cancelRun(mockPlan.id, 'user-42', testActor);

      expect(planRunsRepository.stampCancelRequested).toHaveBeenCalledWith(
        mockPlan.id,
        'user-42',
      );
      expect(mockPublishCancel).toHaveBeenCalledWith(mockPlan.id);
      expect(result.cancelRequested).toBe(true);
      expect(result.outcome).toBe('CANCELLATION_REQUESTED');
      // The point of the guard: the plan is left exactly as it was.
      expect(result.planStatusAfter).toBeNull();
      expect(repo.update).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
      expect(mockEmitTaskStatusChanged).not.toHaveBeenCalled();
    });

    test('a local abort still reports RUN_STOPPING even for an unsupervised run', async () => {
      // Channel 0 aborting a controller this process owns is a proven stop, not a
      // request — so it earns RUN_STOPPING regardless of what the stamped row says.
      repo.findOne
        .mockResolvedValueOnce({ ...mockPlan, status: 'IN_PROGRESS' })
        .mockResolvedValueOnce({ ...mockPlan, status: 'PENDING' });
      mockGetJobs.mockResolvedValue([]);
      mockPlanRunCancellationAbort.mockReturnValue(true);
      planRunsRepository.stampCancelRequested.mockResolvedValue(
        'run-interactive',
      );
      planRunsRepository.findRunById.mockResolvedValue(
        planRunsFactory.build({
          heartbeatExpected: false,
        }),
      );

      const result = await service.cancelRun(mockPlan.id, null, testActor);

      expect(result.outcome).toBe('RUN_STOPPING');
    });

    test('removes a waiting job and sets plan and tasks to PENDING', async () => {
      const remove = vi.fn().mockResolvedValue(undefined);
      mockGetJobs.mockResolvedValue([
        {
          data: { planId: mockPlan.id },
          getState: vi.fn(),
          id: 'job-99',
          name: RUN_PLAN_ORCHESTRATOR_JOB_NAME,
          remove,
        },
      ]);
      repo.findOne
        .mockResolvedValueOnce(mockPlan)
        .mockResolvedValueOnce({ ...mockPlan, status: 'PENDING' });
      mockTaskSelectGetMany.mockResolvedValueOnce([
        { id: 'task-queued', status: 'QUEUED' },
      ]);

      const result = await service.cancelRun(mockPlan.id, null, testActor);

      expect(remove).toHaveBeenCalledOnce();
      expect(result.removedJobIds).toEqual(['job-99']);
      // The removed job's QUEUED plan_runs row is settled, keyed on the plans queue + job id.
      expect(
        planRunsRepository.settleQueuedRunsCancelledByJobIds,
      ).toHaveBeenCalledWith(PLANS_QUEUE_NAME, ['job-99']);
      expect(result.outcome).toBe('RUN_CANCELLED');
      expect(result.planStatusAfter).toBe('PENDING');
      // Routed through the applyStatusChange chokepoint: the row now persists via
      // manager.getRepository(Plan).save(...) (repo.save here) instead of the old bare
      // repo.update — same resulting row, different write API.
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ completedAt: null, status: 'PENDING' }),
      );
      expect(mockTaskUpdateQueryBuilder.set).toHaveBeenCalledWith({
        status: 'PENDING',
      });
      expect(mockEmitTaskStatusChanged).toHaveBeenCalledWith({
        planId: mockPlan.id,
        status: 'PENDING',
        taskId: 'task-queued',
      });
      // New coverage: the bulk task-status write now captures a status_change per affected
      // task too, attributed to the request principal (cancelRun is user-initiated, fatal).
      expect(mockRecordStatusChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          actorKind: testActor.actorKind,
          actorSub: testActor.actorSub,
          entity: 'task',
          from: 'QUEUED',
          taskId: 'task-queued',
          to: 'PENDING',
        }),
      );
    });

    test('settles no queued row when the only job is active and could not be removed', async () => {
      mockGetJobs.mockResolvedValue([
        {
          data: { planId: mockPlan.id },
          getState: vi.fn().mockResolvedValue('active'),
          id: 'job-active',
          name: RUN_PLAN_ORCHESTRATOR_JOB_NAME,
          remove: vi.fn().mockRejectedValue(new Error('locked')),
        },
      ]);
      repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });

      const result = await service.cancelRun(mockPlan.id, null, testActor);

      expect(result.activeJobIdsCouldNotCancel).toEqual(['job-active']);
      // A started job's row is the worker's to settle: nothing removed, nothing settled here.
      expect(
        planRunsRepository.settleQueuedRunsCancelledByJobIds,
      ).toHaveBeenCalledWith(PLANS_QUEUE_NAME, []);
    });

    describe('a SCHEDULED run (delayed job + plan_runs row), per-plan cancel', () => {
      const scheduledRow = planRunsFactory.build({
        bullmqJobId: 'scheduled-plan-run-abc',
        id: 'run-scheduled',
        planId: mockPlan.id,
        status: 'SCHEDULED',
      });
      const delayedJob = (
        remove: () => Promise<void>,
        id = 'scheduled-plan-run-abc',
      ) => {
        return {
          data: { planId: mockPlan.id },
          getState: vi.fn().mockResolvedValue('delayed'),
          id,
          name: RUN_PLAN_ORCHESTRATOR_JOB_NAME,
          remove,
        };
      };

      test('removes the delayed job and settles the row CANCELLED without resetting the plan or its tasks', async () => {
        // Scheduling never changed the plan or task statuses, so cancelling it must not either:
        // a COMPLETED plan with a future scheduled run stays COMPLETED.
        const remove = vi.fn().mockResolvedValue(undefined);
        mockGetJobs.mockResolvedValue([delayedJob(remove)]);
        planRunsRepository.findScheduledByPlanId.mockResolvedValue([
          scheduledRow,
        ]);
        planRunsRepository.settleScheduledRunsCancelled.mockResolvedValue(1);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'COMPLETED' });

        const result = await service.cancelRun(mockPlan.id, null, testActor);

        expect(remove).toHaveBeenCalledOnce();
        expect(
          planRunsRepository.settleScheduledRunsCancelled,
        ).toHaveBeenCalledWith(mockPlan.id, []);
        expect(result.removedJobIds).toEqual(['scheduled-plan-run-abc']);
        expect(result.outcome).toBe('RUN_CANCELLED');
        expect(result.planStatusAfter).toBeNull();
        expect(repo.save).not.toHaveBeenCalled();
        expect(mockEmitTaskStatusChanged).not.toHaveBeenCalled();
      });

      test('returns a SCHEDULED plan to PENDING and leaves its tasks alone (D4)', async () => {
        const remove = vi.fn().mockResolvedValue(undefined);
        mockGetJobs.mockResolvedValue([delayedJob(remove)]);
        planRunsRepository.findScheduledByPlanId.mockResolvedValue([
          scheduledRow,
        ]);
        planRunsRepository.settleScheduledRunsCancelled.mockResolvedValue(1);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'SCHEDULED' });

        const result = await service.cancelRun(mockPlan.id, null, testActor);

        expect(result.outcome).toBe('RUN_CANCELLED');
        expect(result.planStatusAfter).toBe('PENDING');
        expect(repo.save).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'PENDING' }),
        );
        expect(mockEmitTaskStatusChanged).not.toHaveBeenCalled();
        // A scheduled plan has no live run to stop.
        expect(planRunsRepository.stampCancelRequested).not.toHaveBeenCalled();
      });

      test('still resets the plan when an ordinary queued job is removed alongside the scheduled one', async () => {
        mockGetJobs.mockResolvedValue([
          delayedJob(vi.fn().mockResolvedValue(undefined)),
          delayedJob(vi.fn().mockResolvedValue(undefined), 'job-queued-now'),
        ]);
        planRunsRepository.findScheduledByPlanId.mockResolvedValue([
          scheduledRow,
        ]);
        planRunsRepository.settleScheduledRunsCancelled.mockResolvedValue(1);
        repo.findOne
          .mockResolvedValueOnce({ ...mockPlan, status: 'QUEUED' })
          .mockResolvedValueOnce({ ...mockPlan, status: 'PENDING' });

        const result = await service.cancelRun(mockPlan.id, null, testActor);

        expect(result.outcome).toBe('RUN_CANCELLED');
        expect(result.planStatusAfter).toBe('PENDING');
        expect(repo.save).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'PENDING' }),
        );
      });

      test('re-runs the plan auto-close once the cancelled scheduled run no longer holds a done plan open', async () => {
        mockGetJobs.mockResolvedValue([]);
        planRunsRepository.findScheduledByPlanId.mockResolvedValue([
          scheduledRow,
        ]);
        planRunsRepository.settleScheduledRunsCancelled.mockResolvedValue(1);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });
        vi.spyOn(
          service,
          'completeParentPlanIfTasksDone',
        ).mockResolvedValueOnce(true);

        const result = await service.cancelRun(mockPlan.id, null, testActor);

        expect(service.completeParentPlanIfTasksDone).toHaveBeenCalledWith(
          mockPlan.id,
          testActor,
        );
        expect(result.planStatusAfter).toBe('COMPLETED');
      });

      test('still settles a SCHEDULED row whose delayed job was already lost from the queue', async () => {
        // Redis lost the job (or someone removed it): without this the row would read SCHEDULED
        // forever. No job to remove, but a row was settled, so the cancel is a real cancel.
        mockGetJobs.mockResolvedValue([]);
        planRunsRepository.findScheduledByPlanId.mockResolvedValue([
          scheduledRow,
        ]);
        planRunsRepository.settleScheduledRunsCancelled.mockResolvedValue(1);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });

        const result = await service.cancelRun(mockPlan.id, null, testActor);

        expect(result.removedJobIds).toEqual([]);
        expect(result.noMatchingJob).toBe(true);
        expect(result.outcome).toBe('RUN_CANCELLED');
        expect(result.planStatusAfter).toBeNull();
      });

      test('leaves the row of a job a worker holds locked (it is firing right now) to the worker', async () => {
        const remove = vi.fn().mockRejectedValue(new Error('locked'));
        mockGetJobs.mockResolvedValue([
          {
            data: { planId: mockPlan.id },
            getState: vi.fn().mockResolvedValue('active'),
            id: 'scheduled-plan-run-fired',
            name: RUN_PLAN_ORCHESTRATOR_JOB_NAME,
            remove,
          },
        ]);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });

        const result = await service.cancelRun(mockPlan.id, null, testActor);

        expect(
          planRunsRepository.settleScheduledRunsCancelled,
        ).toHaveBeenCalledWith(mockPlan.id, ['scheduled-plan-run-fired']);
        expect(result.activeJobIdsCouldNotCancel).toEqual([
          'scheduled-plan-run-fired',
        ]);
      });

      test('is idempotent: a repeat cancel (run already CANCELLED, or fired and settled) is a NO_ACTIVE_RUN no-op', async () => {
        // Nothing queued, no SCHEDULED row left (the guarded settle matches 0 rows), plan not
        // cancelable: the second cancel must not stamp, publish, or touch plan or tasks.
        mockGetJobs.mockResolvedValue([]);
        planRunsRepository.settleScheduledRunsCancelled.mockResolvedValue(0);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'COMPLETED' });

        const result = await service.cancelRun(mockPlan.id, null, testActor);

        expect(result.outcome).toBe('NO_ACTIVE_RUN');
        expect(result.noMatchingJob).toBe(true);
        expect(result.planStatusAfter).toBeNull();
        expect(planRunsRepository.stampCancelRequested).not.toHaveBeenCalled();
        expect(mockPublishCancel).not.toHaveBeenCalled();
        expect(repo.save).not.toHaveBeenCalled();
        expect(mockEmitTaskStatusChanged).not.toHaveBeenCalled();
      });
    });

    describe('run-scoped cancel (planRunId)', () => {
      const scheduledRun = planRunsFactory.build({
        bullmqJobId: 'scheduled-plan-run-abc',
        id: 'run-scheduled',
        planId: mockPlan.id,
        status: 'SCHEDULED',
      });
      beforeEach(() => {
        // The shared mock's call history is not reset between tests; these tests assert no abort.
        mockPlanRunCancellationAbort.mockClear();
      });

      const cancelScoped = (): ReturnType<typeof service.cancelRun> => {
        return service.cancelRun(
          mockPlan.id,
          'user-42',
          testActor,
          'run-scheduled',
        );
      };

      const expectPlanAndLiveRunUntouched = (): void => {
        // No per-plan scan, no abort, no cancel marker, no pub/sub: a live run is never signalled.
        expect(mockGetJobs).not.toHaveBeenCalled();
        expect(mockPlanRunCancellationAbort).not.toHaveBeenCalled();
        expect(planRunsRepository.stampCancelRequested).not.toHaveBeenCalled();
        expect(mockPublishCancel).not.toHaveBeenCalled();
        expect(
          planRunsRepository.settleScheduledRunsCancelled,
        ).not.toHaveBeenCalled();
        // Neither the (non-SCHEDULED) plan status nor the tasks are written.
        expect(repo.save).not.toHaveBeenCalled();
        expect(mockEmitTaskStatusChanged).not.toHaveBeenCalled();
      };

      test('returns a SCHEDULED plan to PENDING once its scheduled run is cancelled (D4)', async () => {
        const remove = vi.fn().mockResolvedValue(undefined);
        mockGetJob.mockResolvedValue({ getState: vi.fn(), remove });
        planRunsRepository.findRunById.mockResolvedValue(scheduledRun);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'SCHEDULED' });

        const result = await cancelScoped();

        expect(result.outcome).toBe('RUN_CANCELLED');
        expect(result.planStatusAfter).toBe('PENDING');
        expect(repo.save).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'PENDING' }),
        );
        expect(mockRecordStatusChange).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ from: 'SCHEDULED', to: 'PENDING' }),
        );
        // Tasks were never touched by scheduling, so they are not touched by the cancel either.
        expect(mockEmitTaskStatusChanged).not.toHaveBeenCalled();
      });

      test('leaves the plan alone when the row was already settled by a fire', async () => {
        mockGetJob.mockResolvedValue(undefined);
        planRunsRepository.settleScheduledRunCancelled.mockResolvedValue(false);
        planRunsRepository.findRunById.mockResolvedValue(scheduledRun);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'SCHEDULED' });

        const result = await cancelScoped();

        expect(result.planStatusAfter).toBeNull();
        expect(repo.save).not.toHaveBeenCalled();
      });

      test('cancels only that run: removes its delayed job and settles its row, leaving a live run on the same plan alone', async () => {
        const remove = vi.fn().mockResolvedValue(undefined);
        mockGetJob.mockResolvedValue({ getState: vi.fn(), remove });
        planRunsRepository.findRunById.mockResolvedValue(scheduledRun);
        // Another run is live on this very plan.
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });

        const result = await cancelScoped();

        expect(mockGetJob).toHaveBeenCalledWith('scheduled-plan-run-abc');
        expect(remove).toHaveBeenCalledOnce();
        expect(
          planRunsRepository.settleScheduledRunCancelled,
        ).toHaveBeenCalledWith('run-scheduled');
        expect(result).toEqual({
          activeJobIdsCouldNotCancel: [],
          cancelRequested: false,
          noMatchingJob: false,
          outcome: 'RUN_CANCELLED',
          planId: mockPlan.id,
          planStatusAfter: null,
          removedJobIds: ['scheduled-plan-run-abc'],
          signaledActiveRunToStop: false,
        });
        expectPlanAndLiveRunUntouched();
      });

      test('still settles the row when its delayed job is already gone from the queue', async () => {
        mockGetJob.mockResolvedValue(undefined);
        planRunsRepository.findRunById.mockResolvedValue(scheduledRun);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });

        const result = await cancelScoped();

        expect(
          planRunsRepository.settleScheduledRunCancelled,
        ).toHaveBeenCalledWith('run-scheduled');
        expect(result.outcome).toBe('RUN_CANCELLED');
        expect(result.removedJobIds).toEqual([]);
        expect(result.noMatchingJob).toBe(true);
        expectPlanAndLiveRunUntouched();
      });

      test('reports a job a worker holds locked (firing right now) and leaves the row to the worker', async () => {
        mockGetJob.mockResolvedValue({
          getState: vi.fn().mockResolvedValue('active'),
          remove: vi.fn().mockRejectedValue(new Error('locked')),
        });
        planRunsRepository.findRunById.mockResolvedValue(scheduledRun);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'IN_PROGRESS' });

        const result = await cancelScoped();

        expect(result.activeJobIdsCouldNotCancel).toEqual([
          'scheduled-plan-run-abc',
        ]);
        expect(result.outcome).toBe('NO_ACTIVE_RUN');
        expect(
          planRunsRepository.settleScheduledRunCancelled,
        ).not.toHaveBeenCalled();
        expectPlanAndLiveRunUntouched();
      });

      test('rethrows a job removal failure that is not a worker lock', async () => {
        mockGetJob.mockResolvedValue({
          getState: vi.fn().mockResolvedValue('delayed'),
          remove: vi.fn().mockRejectedValue(new Error('redis down')),
        });
        planRunsRepository.findRunById.mockResolvedValue(scheduledRun);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });

        await expect(cancelScoped()).rejects.toThrow('redis down');
        expect(
          planRunsRepository.settleScheduledRunCancelled,
        ).not.toHaveBeenCalled();
      });

      test('re-runs the plan auto-close after settling the run', async () => {
        mockGetJob.mockResolvedValue(undefined);
        planRunsRepository.findRunById.mockResolvedValue(scheduledRun);
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });
        vi.spyOn(
          service,
          'completeParentPlanIfTasksDone',
        ).mockResolvedValueOnce(true);

        await cancelScoped();

        expect(service.completeParentPlanIfTasksDone).toHaveBeenCalledWith(
          mockPlan.id,
          testActor,
        );
      });

      test('rejects a planRunId that names no run, or a run of another plan', async () => {
        repo.findOne.mockResolvedValue({ ...mockPlan, status: 'PENDING' });
        planRunsRepository.findRunById.mockResolvedValueOnce(null);

        await expect(cancelScoped()).rejects.toBeInstanceOf(
          BadRequestException,
        );

        planRunsRepository.findRunById.mockResolvedValueOnce(
          planRunsFactory.build({
            ...scheduledRun,
            planId: 'some-other-plan',
          }),
        );

        await expect(cancelScoped()).rejects.toBeInstanceOf(
          BadRequestException,
        );
        expect(mockGetJob).not.toHaveBeenCalled();
        expect(
          planRunsRepository.settleScheduledRunCancelled,
        ).not.toHaveBeenCalled();
      });

      test.each(['CANCELLED', 'COMPLETED', 'FAILED', 'MISSED', 'SUPERSEDED'])(
        'is an idempotent no-op for a run already %s',
        async (status) => {
          planRunsRepository.findRunById.mockResolvedValue(
            planRunsFactory.build({
              ...scheduledRun,
              status,
            }),
          );
          repo.findOne.mockResolvedValue({
            ...mockPlan,
            status: 'IN_PROGRESS',
          });

          const result = await cancelScoped();

          expect(result.outcome).toBe('NO_ACTIVE_RUN');
          expect(result.noMatchingJob).toBe(true);
          expect(mockGetJob).not.toHaveBeenCalled();
          expect(
            planRunsRepository.settleScheduledRunCancelled,
          ).not.toHaveBeenCalled();
          expectPlanAndLiveRunUntouched();
        },
      );

      test.each(['QUEUED', 'IN_PROGRESS'])(
        'rejects a run that is %s rather than falling through to a per-plan cancel',
        async (status) => {
          planRunsRepository.findRunById.mockResolvedValue(
            planRunsFactory.build({
              ...scheduledRun,
              status,
            }),
          );
          repo.findOne.mockResolvedValue({
            ...mockPlan,
            status: 'IN_PROGRESS',
          });

          await expect(cancelScoped()).rejects.toThrow(
            new RegExp(`is ${status}, not SCHEDULED`),
          );
          expect(mockGetJob).not.toHaveBeenCalled();
          expect(
            planRunsRepository.settleScheduledRunCancelled,
          ).not.toHaveBeenCalled();
          expectPlanAndLiveRunUntouched();
        },
      );

      test('throws NotFoundException when the plan itself does not exist', async () => {
        repo.findOne.mockResolvedValue(null);

        await expect(cancelScoped()).rejects.toBeInstanceOf(NotFoundException);
      });
    });

    test('reports active job ids when remove fails for a locked job', async () => {
      const remove = vi.fn().mockRejectedValue(new Error('locked'));
      mockGetJobs.mockResolvedValue([
        {
          data: { planId: mockPlan.id },
          getState: vi.fn().mockResolvedValue('active'),
          id: 'job-a',
          name: RUN_PLAN_ORCHESTRATOR_JOB_NAME,
          remove,
        },
      ]);
      repo.findOne.mockResolvedValue(mockPlan);
      mockPlanRunCancellationAbort.mockClear();

      const result = await service.cancelRun(mockPlan.id, null, testActor);

      expect(result.removedJobIds).toEqual([]);
      expect(result.activeJobIdsCouldNotCancel).toEqual(['job-a']);
      expect(result.planStatusAfter).toBeNull();
      // The plan is PENDING (not cancelable), so no abort is attempted. This used to assert the
      // opposite and only passed on call history leaked from earlier tests' shared mock.
      expect(mockPlanRunCancellationAbort).not.toHaveBeenCalled();
      expect(repo.update).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });

    test('sets plan PENDING when an active job cannot be removed but abort succeeds', async () => {
      mockPlanRunCancellationAbort.mockReturnValue(true);
      const remove = vi.fn().mockRejectedValue(new Error('locked'));
      mockGetJobs.mockResolvedValue([
        {
          data: { planId: mockPlan.id },
          getState: vi.fn().mockResolvedValue('active'),
          id: 'job-a',
          name: RUN_PLAN_ORCHESTRATOR_JOB_NAME,
          remove,
        },
      ]);
      repo.findOne
        .mockResolvedValueOnce({ ...mockPlan, status: 'IN_PROGRESS' })
        .mockResolvedValueOnce({ ...mockPlan, status: 'PENDING' });
      mockTaskSelectGetMany.mockResolvedValueOnce([
        { id: 'task-queued', status: 'QUEUED' },
      ]);

      const result = await service.cancelRun(mockPlan.id, null, testActor);

      expect(result.activeJobIdsCouldNotCancel).toEqual(['job-a']);
      expect(result.signaledActiveRunToStop).toBe(true);
      expect(result.planStatusAfter).toBe('PENDING');
      // Routed through the applyStatusChange chokepoint: repo.save replaces the old bare
      // repo.update for this write.
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ completedAt: null, status: 'PENDING' }),
      );
      // New coverage: the chokepoint captures a status_change with the correct from/to for this
      // newly-routed write.
      expect(mockRecordStatusChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          entity: 'plan',
          from: 'IN_PROGRESS',
          to: 'PENDING',
        }),
      );
    });
  });
});
