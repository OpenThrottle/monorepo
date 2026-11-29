/**
 * @description GraphQL resolver for Database health, server health, server metrics and server info. databaseHealth for status page (DB); serverHealth returns API, DB, Redis; serverMetrics returns process CPU and memory.
 */

import { Query, Resolver } from '@nestjs/graphql';
import { Public } from '@openthrottle/nestjs-auth';

import { ProcessMetricsService } from '../../metrics/process-metrics/process-metrics.service.ts';
import { HealthService } from './health.service.ts';
import { ServerHealthObject } from './server-health.object.ts';
import { ServerInfoObject } from './server-info.object.ts';
import { ServerMetricsObject } from './server-metrics.object.ts';

/** @description Database health status: ok, unconfigured, or unreachable. */
type HealthStatus = 'ok' | 'unconfigured' | 'unreachable';

@Public()
@Resolver()
export class HealthResolver {
  constructor(
    private readonly healthService: HealthService,
    private readonly processMetrics: ProcessMetricsService,
  ) {}

  /**
   * @description Database health for status page. Returns "ok" if DB is reachable, "unconfigured" if no config, "unreachable" on error.
   */
  @Query(() => String, {
    description: `Database health: ok | unconfigured | unreachable. Used by app status page.`,
  })
  async databaseHealth(): Promise<HealthStatus> {
    return this.healthService.getDatabaseStatus();
  }

  /**
   * @description Server health: API (ok when resolver runs), OpenThrottle DB, Redis (BullMQ), and WebSocket. Each component is ok, unconfigured, or unreachable.
   */
  @Query(() => ServerHealthObject, {
    description: `Server health: API, OpenThrottle DB, cms DB, Redis (BullMQ), and WebSocket. Each component is ok | unconfigured | unreachable.`,
  })
  async serverHealth(): Promise<ServerHealthObject> {
    return this.healthService.getServerHealth();
  }

  /**
   * @description Current process metrics: memory (RSS, heap, external in MB) and CPU (user/system in ms). Same data as GET /metrics.
   */
  @Query(() => ServerMetricsObject, {
    description: `Current process CPU and memory snapshot. Memory in MB; CPU in ms (cumulative). Same data as REST GET /metrics.`,
  })
  serverMetrics(): ServerMetricsObject {
    return this.processMetrics.getCurrentSnapshot();
  }

  /**
   * @description Static facts about the running build. Cheap, unlike serverHealth: it pings nothing.
   */
  @Query(() => ServerInfoObject, {
    description: `Static facts about the running server build, currently its package.json version.`,
  })
  serverInfo(): ServerInfoObject {
    return this.healthService.getServerInfo();
  }
}
