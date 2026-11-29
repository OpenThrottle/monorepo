/**
 * @description Unit tests for the workstream timeline resolver: window bounds,
 * per-kind row caps and truncation, filter combinations, open-ended sessions,
 * and the derived-end rule that keeps a queued-at from reading as a start.
 */

import { asMock } from '@openthrottle/nestjs-testing';
import type { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  TIMELINE_LANE_GROUPING,
  TIMELINE_MARKER_KIND,
  TIMELINE_SPAN_KIND,
} from './timeline.enum.ts';
import type { WorkstreamTimelineInput } from './timeline.input.ts';
import { TimelineResolver } from './timeline.resolver.ts';

type QueryFn = (sql: string, params?: unknown[]) => Promise<unknown[]>;

/** @description Mirrors the resolver's own cap; asserted rather than imported so a change is visible here. */
const ROWS_PER_KIND = 500;
const FIXED_NOW = new Date('2026-09-05T00:00:00.000Z');

afterEach(() => {
  vi.useRealTimers();
});

/** @description The resolver only ever calls `query` on the DataSource. */
const asDataSource = (query: QueryFn): DataSource => {
  return asMock<DataSource>({ query });
};

const baseInput = (
  overrides: Partial<WorkstreamTimelineInput> = {},
): WorkstreamTimelineInput => {
  return {
    checkoutId: null,
    driver: null,
    from: new Date('2026-09-01T00:00:00Z'),
    gitBranch: null,
    grouping: null,
    markerKinds: [],
    planId: null,
    spanKinds: [],
    to: new Date('2026-09-08T00:00:00Z'),
    ...overrides,
  };
};

describe('TimelineResolver.workstreamTimeline', () => {
  let query: ReturnType<typeof vi.fn<QueryFn>>;
  let resolver: TimelineResolver;

  beforeEach(() => {
    query = vi.fn().mockResolvedValue([]);
    resolver = new TimelineResolver(asDataSource(query));
  });

  describe('window bounds', () => {
    it('rejects a window wider than the documented maximum', async () => {
      await expect(
        resolver.workstreamTimeline(
          baseInput({
            from: new Date('2026-01-01T00:00:00Z'),
            to: new Date('2026-12-01T00:00:00Z'),
          }),
        ),
      ).rejects.toThrow(/90 days/);

      expect(query).not.toHaveBeenCalled();
    });

    it('rejects an inverted window', async () => {
      await expect(
        resolver.workstreamTimeline(
          baseInput({
            from: new Date('2026-09-08T00:00:00Z'),
            to: new Date('2026-09-01T00:00:00Z'),
          }),
        ),
      ).rejects.toThrow(/after from/);
    });

    it('accepts a window exactly at the maximum', async () => {
      const result = await resolver.workstreamTimeline(
        baseInput({
          from: new Date('2026-01-01T00:00:00Z'),
          to: new Date('2026-04-01T00:00:00Z'),
        }),
      );

      expect(result.spans).toEqual([]);
    });
  });

  describe('kind allowlist', () => {
    it('issues no query at all when both kind lists are empty', async () => {
      await resolver.workstreamTimeline(baseInput());

      expect(query).not.toHaveBeenCalled();
    });

    it('queries only the requested kinds', async () => {
      await resolver.workstreamTimeline(
        baseInput({
          markerKinds: [TIMELINE_MARKER_KIND.GRILLING],
          spanKinds: [TIMELINE_SPAN_KIND.PLAN_RUN],
        }),
      );

      expect(query).toHaveBeenCalledTimes(2);
      const sql = query.mock.calls.map(([text]) => text).join('\n');
      expect(sql).toContain('FROM plan_runs');
      expect(sql).toContain("skill_name = 'grilling'");
      expect(sql).not.toContain('scheduled_agent_job_runs');
    });

    it('queries every kind when the lists are null', async () => {
      await resolver.workstreamTimeline(
        baseInput({ markerKinds: null, spanKinds: null }),
      );

      // 3 span kinds + 6 marker kinds
      expect(query).toHaveBeenCalledTimes(9);
    });
  });

  describe('row caps and truncation', () => {
    it('never reads a soft-deleted plan or task', async () => {
      await resolver.workstreamTimeline(
        baseInput({ markerKinds: null, spanKinds: null }),
      );

      for (const [sql] of query.mock.calls) {
        const readsPlans = /(?:JOIN|FROM) plans p/.test(sql);
        if (readsPlans) {
          expect(sql).toMatch(
            /plans p ON p\.id = [\w.]+ AND p\.deleted_at IS NULL/,
          );
        }
        if (/FROM tasks t/.test(sql)) {
          expect(sql).toContain('t.deleted_at IS NULL');
        }
      }
    });

    it('applies a LIMIT to every leg', async () => {
      await resolver.workstreamTimeline(
        baseInput({ markerKinds: null, spanKinds: null }),
      );

      for (const [sql] of query.mock.calls) {
        expect(sql).toMatch(/LIMIT \$\d+/);
      }
    });

    it('flags truncation once a leg fills its cap', async () => {
      query.mockResolvedValue(
        Array.from({ length: ROWS_PER_KIND }, (_unused, index) => ({
          at: '2026-09-02T00:00:00Z',
          branch: null,
          id: `task-${index}`,
          plan_id: 'plan-1',
          plan_title: 'Plan One',
          task_id: `task-${index}`,
          title: 'A task',
          url: null,
        })),
      );

      const result = await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.TASK_ADDED] }),
      );

      expect(result.truncation).toEqual([
        { kind: 'TASK_ADDED', returned: ROWS_PER_KIND, truncated: true },
      ]);
    });

    it('does not flag truncation for a short leg', async () => {
      query.mockResolvedValue([
        {
          at: '2026-09-02T00:00:00Z',
          branch: null,
          id: 'task-1',
          plan_id: 'plan-1',
          plan_title: 'Plan One',
          task_id: 'task-1',
          title: 'A task',
          url: null,
        },
      ]);

      const result = await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.TASK_ADDED] }),
      );

      expect(result.truncation[0]?.truncated).toBe(false);
      expect(result.markers).toHaveLength(1);
    });
  });

  describe('derived ends', () => {
    it('always flags a plan run end as derived, even when the row is closed', async () => {
      query.mockResolvedValue([
        {
          branch: 'feat/x',
          checkout_id: null,
          conversation_id: null,
          driver: 'claude',
          ends_at: '2026-09-02T01:00:00Z',
          id: 'run-1',
          model: 'claude-opus-5',
          plan_id: 'plan-1',
          plan_title: 'Plan One',
          starts_at: '2026-09-02T00:00:00Z',
          status: 'COMPLETED',
          title: 'Plan One',
        },
      ]);

      const result = await resolver.workstreamTimeline(
        baseInput({ spanKinds: [TIMELINE_SPAN_KIND.PLAN_RUN] }),
      );

      expect(result.spans[0]?.derivedEnd).toBe(true);
      expect(result.spans[0]?.endsAt).toEqual(new Date('2026-09-02T01:00:00Z'));
    });

    it('treats a closed work session as measured', async () => {
      query.mockResolvedValue([
        {
          branch: null,
          checkout_id: null,
          conversation_id: null,
          driver: 'claude-code',
          ends_at: '2026-09-02T02:00:00Z',
          id: 'session-1',
          model: null,
          plan_id: 'plan-1',
          plan_title: 'Plan One',
          starts_at: '2026-09-02T00:00:00Z',
          status: 'explicit',
          title: 'A session',
        },
      ]);

      const result = await resolver.workstreamTimeline(
        baseInput({ spanKinds: [TIMELINE_SPAN_KIND.WORK_SESSION] }),
      );

      expect(result.spans[0]?.derivedEnd).toBe(false);
    });

    it('clamps an open session to now and flags it derived', async () => {
      query.mockResolvedValue([
        {
          branch: null,
          checkout_id: null,
          conversation_id: null,
          driver: 'claude-code',
          ends_at: null,
          id: 'session-open',
          model: null,
          plan_id: null,
          plan_title: null,
          starts_at: '2026-09-02T00:00:00Z',
          status: null,
          title: 'An open session',
        },
      ]);

      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(FIXED_NOW);
      const before = FIXED_NOW.getTime();
      const result = await resolver.workstreamTimeline(
        baseInput({ spanKinds: [TIMELINE_SPAN_KIND.WORK_SESSION] }),
      );

      const span = result.spans[0];
      expect(span?.derivedEnd).toBe(true);
      expect(span?.endsAt.getTime()).toBeGreaterThanOrEqual(before);
      // Subjectless sessions are first-class; they land in the shared lane.
      expect(span?.laneKey).toBe('unattributed');
    });
  });

  describe('filters', () => {
    it('passes plan, driver, checkout and branch filters to the plan-run leg', async () => {
      await resolver.workstreamTimeline(
        baseInput({
          checkoutId: 'checkout-1',
          driver: 'claude',
          gitBranch: 'main',
          planId: 'plan-1',
          spanKinds: [TIMELINE_SPAN_KIND.PLAN_RUN],
        }),
      );

      const params = query.mock.calls[0]?.[1] ?? [];
      expect(params).toContain('plan-1');
      expect(params).toContain('claude');
      expect(params).toContain('checkout-1');
      expect(params).toContain('main');
    });

    it('skips the scheduled-run leg entirely when a plan filter is set', async () => {
      const result = await resolver.workstreamTimeline(
        baseInput({
          planId: 'plan-1',
          spanKinds: [TIMELINE_SPAN_KIND.SCHEDULED_RUN],
        }),
      );

      expect(query).not.toHaveBeenCalled();
      expect(result.spans).toEqual([]);
      expect(result.truncation[0]?.returned).toBe(0);
    });

    it('composes a readable title for a status change', async () => {
      // The raw external_key is a dedupe discriminator
      // ("status_change:task:<uuid>:COMPLETED:<uuid>"), which is unreadable in
      // a tooltip; the payload holds the actual transition.
      await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.STATUS_CHANGE] }),
      );

      const sql = query.mock.calls[0]?.[0] ?? '';
      expect(sql).toContain("wa.payload->>'from'");
      expect(sql).toContain("wa.payload->>'to'");
      expect(sql).toContain("wa.payload->>'entity'");
    });

    it('excludes never-touched tasks from the task-updated leg', async () => {
      await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.TASK_UPDATED] }),
      );

      expect(query.mock.calls[0]?.[0]).toContain(
        't.updated_at <> t.created_at',
      );
    });
  });

  describe('lane grouping', () => {
    it('keys plan-run lanes by driver under BY_DRIVER', async () => {
      query.mockResolvedValue([
        {
          branch: 'feat/x',
          checkout_id: 'checkout-1',
          conversation_id: null,
          driver: 'cursor',
          ends_at: '2026-09-02T01:00:00Z',
          id: 'run-1',
          model: null,
          plan_id: 'plan-1',
          plan_title: 'Plan One',
          starts_at: '2026-09-02T00:00:00Z',
          status: 'COMPLETED',
          title: 'Plan One',
        },
      ]);

      const result = await resolver.workstreamTimeline(
        baseInput({
          grouping: TIMELINE_LANE_GROUPING.BY_DRIVER,
          spanKinds: [TIMELINE_SPAN_KIND.PLAN_RUN],
        }),
      );

      expect(result.spans[0]?.laneKey).toBe('driver:cursor');
      expect(result.spans[0]?.laneLabel).toBe('cursor');
    });

    it('puts grilling in the skills lane under BY_PLAN', async () => {
      query.mockResolvedValue([
        {
          at: '2026-09-02T00:00:00Z',
          branch: 'feat/x',
          id: 'skill-1',
          plan_id: null,
          plan_title: null,
          task_id: null,
          title: 'feat/x',
          url: null,
          user_id: null,
        },
      ]);

      const result = await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.GRILLING] }),
      );

      expect(result.markers[0]?.laneKey).toBe('skills');
    });
  });

  describe('grilling attribution', () => {
    const grillingRow = (userId: string | null) => {
      return {
        at: '2026-09-02T00:00:00Z',
        branch: 'feat/x',
        id: 'skill-1',
        plan_id: null,
        plan_title: null,
        task_id: null,
        title: 'feat/x',
        url: null,
        user_id: userId,
      };
    };

    it('selects user_id so an attributed event can be told from an unattributed one', async () => {
      await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.GRILLING] }),
      );

      const sql = query.mock.calls.map(([text]) => text).join('\n');
      expect(sql).toContain('sue.user_id');
    });

    it('surfaces the resolved user on the marker', async () => {
      query.mockResolvedValue([grillingRow('user-1')]);

      const result = await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.GRILLING] }),
      );

      expect(result.markers[0]?.userId).toBe('user-1');
    });

    it('keeps an unattributed event rather than filtering it out', async () => {
      query.mockResolvedValue([grillingRow(null)]);

      const result = await resolver.workstreamTimeline(
        baseInput({ markerKinds: [TIMELINE_MARKER_KIND.GRILLING] }),
      );

      expect(result.markers).toHaveLength(1);
      expect(result.markers[0]?.userId).toBeNull();
      expect(result.markers[0]?.branch).toBe('feat/x');
    });

    it('never narrows the query by user_id — branch stays the only fallback filter', async () => {
      await resolver.workstreamTimeline(
        baseInput({
          gitBranch: 'feat/x',
          markerKinds: [TIMELINE_MARKER_KIND.GRILLING],
        }),
      );

      const [sql] = query.mock.calls[0] ?? [];
      expect(sql).toContain('sue.git_branch = $3::text');
      expect(sql).not.toContain('sue.user_id =');
    });
  });

  describe('ordering', () => {
    it('returns spans oldest first regardless of leg order', async () => {
      const planRunRows = [
        {
          branch: null,
          checkout_id: null,
          conversation_id: null,
          driver: null,
          ends_at: '2026-09-05T00:00:00Z',
          id: 'later',
          model: null,
          plan_id: 'plan-1',
          plan_title: 'Plan One',
          starts_at: '2026-09-04T00:00:00Z',
          status: null,
          title: 'later',
        },
      ];
      const otherRows = [
        {
          branch: null,
          checkout_id: null,
          conversation_id: null,
          driver: null,
          ends_at: '2026-09-02T00:00:00Z',
          id: 'earlier',
          model: null,
          plan_id: 'plan-1',
          plan_title: 'Plan One',
          starts_at: '2026-09-01T00:00:00Z',
          status: null,
          title: 'earlier',
        },
      ];
      query.mockImplementation((sql) => {
        const isPlanRunQuery = sql.includes('plan_runs');

        return Promise.resolve(isPlanRunQuery ? planRunRows : otherRows);
      });

      const result = await resolver.workstreamTimeline(
        baseInput({
          spanKinds: [
            TIMELINE_SPAN_KIND.PLAN_RUN,
            TIMELINE_SPAN_KIND.WORK_SESSION,
          ],
        }),
      );

      expect(result.spans.map((span) => span.id)).toEqual(['earlier', 'later']);
    });
  });
});
