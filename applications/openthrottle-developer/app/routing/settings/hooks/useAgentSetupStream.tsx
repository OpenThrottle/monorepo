/**
 * @description Live stdout/stderr stream for an agent-CLI install/update run. Subscribes to
 * agentSetupChunkAdded(runId) over graphql-ws, keying chunks by id (the server buffers + replays, so
 * a late subscriber misses nothing) and ordering by sortOrder. Exposes a terminal `done` flag +
 * `error` so the caller can stop the spinner and revalidate the loader. SSR-safe: with no browser ws
 * client (or no runId) it returns the empty initial state and opens no subscription.
 */
import { useSubscription } from '@openthrottle/react-router-graphql';
import * as React from 'react';

import type {
  AgentSetupChunkAddedSubscription,
  AgentSetupChunkFragment,
} from '~/__generated__/graphql';
import { AgentSetupChunkAddedDocument } from '~/__generated__/graphql';
import { getGraphqlWsClient } from '~/services/getGraphqlWsClient';

export interface UseAgentSetupStreamResult {
  readonly chunks: readonly AgentSetupChunkFragment[];
  readonly done: boolean;
  readonly error: string | null;
}

/** @description Subscribe to a run's output. `runId` null/empty ⇒ inert (no subscription, empty state). */
export function useAgentSetupStream(
  runId: string | null,
): UseAgentSetupStreamResult {
  // Hooks
  const [byId, setById] = React.useState<
    ReadonlyMap<string, AgentSetupChunkFragment>
  >(() => new Map());

  // Setup
  const client = React.useMemo(() => getGraphqlWsClient(), []);
  const result = React.useMemo((): UseAgentSetupStreamResult => {
    const chunks = Array.from(byId.values()).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    const terminal = chunks.find((chunk) => chunk.done);

    return {
      chunks,
      done: terminal !== undefined,
      error: terminal?.error ?? null,
    };
  }, [byId]);

  // Handlers
  const onData = (data: AgentSetupChunkAddedSubscription): void => {
    const chunk = data.agentSetupChunkAdded;

    setById((previous) => {
      if (previous.has(chunk.id)) return previous;

      const next = new Map(previous);
      next.set(chunk.id, chunk);

      return next;
    });
  };

  // Markup

  // Life Cycle
  React.useEffect(() => {
    // A new run starts with a clean slate.
    setById(new Map());
  }, [runId]);

  useSubscription(
    client,
    AgentSetupChunkAddedDocument,
    { runId: runId ?? '' },
    { onData },
    Boolean(runId),
  );

  // 🔌 Short Circuit

  return result;
}
