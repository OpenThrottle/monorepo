/**
 * @description Streams an OpenAI-compatible chat completion from a discovered
 * local endpoint, publishing each token delta to the per-conversation PubSub
 * topic and persisting the accumulated assistant message on completion. Runs
 * fire-and-forget: a publish/persist failure is logged, never thrown, so it can
 * never crash the request that started it.
 */
import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import type {
  ConversationBackend,
  ConversationBackendRun,
  ConversationStreamChunk,
} from '@openthrottle/agentic-conversation-backend';
import {
  classifyCursorFailure,
  CONVERSATION_CLI_BACKENDS,
  CONVERSATION_STREAM_CHUNK_KINDS,
  createCursorAgentSession,
  isAcpChatEnabled,
  isRetryableCursorFailure,
  openAiConversationBackend,
  resolveChatIdleTimeoutMs,
} from '@openthrottle/agentic-conversation-backend';
import type { NormalizedTokenUsage } from '@openthrottle/agentic-token-usage';
import {
  hasUsageCounts,
  normalizeUsage,
  sumUsage,
} from '@openthrottle/agentic-token-usage';
import type { PubSubEngine } from '@openthrottle/nestjs-graphql';
import { conversationStreamTopic, PUB_SUB } from '@openthrottle/nestjs-graphql';
import { LoggerService } from '@openthrottle/nestjs-modules';
import {
  AGENT_TOKEN_USAGE_SOURCES,
  AgentConversationMessagesRepository,
  AgentConversationsRepository,
  AgentTokenUsageRepository,
} from '@openthrottle/nestjs-repositories-server';
import { isRecord, toErrorMessage } from '@openthrottle/nodejs-utils';
import type { UsageLimit } from '@openthrottle/openthrottle-drivers';

import { AgentAccountStampingService } from '../../services/agent-account-stamping/agent-account-stamping.service.ts';
import {
  CONVERSATION_STREAM_CHUNK_FIELD,
  USER_MESSAGE_CHUNK_KIND,
} from './conversation-stream.constants.ts';
import type { StartConversationStreamRun } from './conversation-stream.types.ts';
import type {
  ActiveConversationTurn,
  ConversationStreamChunkEnvelope,
  ConversationStreamChunkPayload,
  TerminalTimeoutMetadata,
  TerminalUsageLimitMetadata,
} from './conversation-stream.types.ts';
import {
  compactReplayChunks,
  composeCursorStartupErrorText,
} from './conversation-stream.utils.ts';

/**
 * @description CLI backends (spawned agent adapters) keyed by the driver-id discriminator,
 * derived from the single `CONVERSATION_CLI_BACKENDS` registry so a new driver's
 * backend is wired in one place (agentic-utils) with no edit here. openai is the
 * default HTTP path when a backend is not in this map.
 */
const CLI_BACKENDS: Readonly<Record<string, ConversationBackend>> =
  CONVERSATION_CLI_BACKENDS;

/** @description Conversation-metadata key holding a backend's persisted session id. */
const sessionMetadataKey = (backend: string): string => {
  return `${backend}SessionId`;
};

/** @description Conversation-metadata key holding the highest message sortOrder a backend has seen. */
const seenThroughMetadataKey = (backend: string): string => {
  return `${backend}SeenThroughSortOrder`;
};

/**
 * @description Serialized `metadataJson` for a turn's terminal chunk: the retryable timeout
 * marker, else the non-retryable usage-limit marker, else none.
 */
const terminalMetadataJson = (
  timedOut: boolean,
  usageLimit: UsageLimit | null,
): string | null => {
  if (timedOut) {
    const timeoutMetadata: TerminalTimeoutMetadata = {
      retryable: true,
      timedOut: true,
    };

    return JSON.stringify(timeoutMetadata);
  }

  if (usageLimit === null) {
    return null;
  }

  const usageLimitMetadata: TerminalUsageLimitMetadata = {
    retryable: false,
    usageLimit,
  };

  return JSON.stringify(usageLimitMetadata);
};

/**
 * @description Narrow a terminal chunk's `metadata.usageLimit` (untyped backend payload) to a
 * {@link UsageLimit}, or null when the turn was not usage-limited.
 */
const readUsageLimit = (value: unknown): UsageLimit | null => {
  if (!isRecord(value)) {
    return null;
  }

  const { rateLimitType, resetsAt } = value;

  return {
    rateLimitType: typeof rateLimitType === 'string' ? rateLimitType : null,
    resetsAt: typeof resetsAt === 'string' ? resetsAt : null,
  };
};

/**
 * The cursor backend discriminator. Cursor is the only CLI backend whose chat
 * session must be minted (`cursor-agent create-chat`) BEFORE its first spawn —
 * done lazily in {@link ConversationStreamService.runStream} so the ~2s mint
 * never blocks the start mutation.
 */
/**
 * @description Metadata key of a persisted `text` marker: the offset in the message body
 * where that text segment (its paragraph break included) starts. Mirrored by `TEXT_SEGMENT_OFFSET_KEY` in
 * `@openthrottle/react-router-chat`, whose replay slices the body at these
 * offsets so narration lands between tool blocks, as it did live.
 */
const TEXT_SEGMENT_OFFSET_KEY = 'bodyOffset';

/**
 * @description What to put between the body so far and a new text segment: nothing for the
 * first one, otherwise enough newlines to make it a paragraph. Backends end a
 * segment mid-line before a tool call ("…now." then "Retrying…"), and glued
 * together they run on — `call.1.` broke a numbered list's markdown.
 */
const paragraphBreakBefore = (body: string): string => {
  if (body === '' || body.endsWith('\n\n')) {
    return '';
  }

  return body.endsWith('\n') ? '\n' : '\n\n';
};

const CURSOR_BACKEND = 'cursor';

/**
 * @description Attempts allowed when minting a cursor chat session. A cold cursor start
 * fails transiently often enough that one stumble should not kill the turn;
 * bounded at two so a persistently broken cursor cannot become a retry storm.
 * Only retryable failures consume a second attempt — see
 * `isRetryableCursorFailure`.
 */
const CURSOR_MINT_MAX_ATTEMPTS = 2;

/**
 * @description Pause between mint attempts. Short on purpose: the user is watching a
 * "Waiting for {model}…" keepalive, and the cold-start conditions this retries
 * resolve on the order of a spawn, not of a backoff schedule.
 */
const CURSOR_MINT_RETRY_DELAY_MS = 500;

/**
 * @description How long a finished turn's chunk buffer is retained after its terminal chunk,
 * so a subscriber that attaches late still replays it in full: the home route
 * only subscribes once the start mutation has returned the conversation id, a
 * turn can complete before the client subscribed, and someone who left the
 * chat mid-turn may come back minutes later, before the reload shows the
 * persisted row.
 */
const BUFFER_GRACE_MS = 5 * 60_000;

/**
 * @description Buffered chunks per conversation that trigger a compaction. Compaction folds
 * consecutive text deltas into one chunk (see `compactReplayChunks`), so a long
 * reply still replays from its first word instead of dropping its head.
 */
const BUFFER_COMPACT_AT_CHUNKS = 5_000;

/** @description Newest chunks a compaction leaves as they are, for the replay/live overlap. */
const BUFFER_COMPACT_KEEP_TAIL = 500;

/**
 * @description Last-resort cap once compaction cannot shrink the buffer further (a turn of
 * thousands of tool calls). Only past this are the oldest chunks dropped.
 */
const BUFFER_HARD_MAX_CHUNKS = 20_000;

@Injectable()
export class ConversationStreamService {
  private readonly controllers = new Map<string, AbortController>();
  // The turn each live controller drives, keyed by the controller itself so it
  // goes away with it: a cancelled turn still unwinding never reports itself as
  // the active one once the next turn has registered.
  private readonly turnsByController = new WeakMap<
    AbortController,
    ActiveConversationTurn
  >();

  // Per-conversation replay buffer of the current/most-recent turn's chunks, so
  // a late subscriber does not miss chunks published before it attached. Evicted
  // BUFFER_GRACE_MS after the turn's terminal chunk. Single-process only (mirrors
  // the in-process PubSub); a multi-process deployment would need shared storage.
  private readonly buffers = new Map<
    string,
    ConversationStreamChunkPayload[]
  >();
  private readonly evictionTimers = new Map<string, NodeJS.Timeout>();
  // Buffer length at which each conversation next compacts. Doubles past what
  // the last compaction left, so a buffer that cannot shrink (all tool events)
  // is not rescanned on every chunk.
  private readonly compactionThresholds = new Map<string, number>();

  // Owner registry for Private-mode (persist=false) streams. A Private turn has
  // no conversation row, so the subscription's DB ownership check cannot
  // authorize it; this map (synthetic conversationId → owning userId) lets the
  // resolver authorize the owner instead. Registered synchronously in `start()`
  // before the start mutation returns, and evicted alongside the replay buffer.
  private readonly ephemeralOwners = new Map<string, string>();

  constructor(
    private readonly conversations: AgentConversationsRepository,
    private readonly logger: LoggerService,
    private readonly messages: AgentConversationMessagesRepository,
    private readonly tokenUsage: AgentTokenUsageRepository,
    private readonly accountStamping: AgentAccountStampingService,
    @Inject(PUB_SUB) private readonly pubSub: PubSubEngine,
  ) {}

  /**
   * Subscribe to a conversation's stream, replaying any buffered chunks of the
   * current/most-recent turn before switching to live deltas. The live iterator
   * is attached BEFORE the buffer is snapshotted so no chunk slips through the
   * gap; the client dedupes the (small) overlap by `messageId:sortOrder`.
   */
  subscribe(
    conversationId: string,
  ): AsyncGenerator<ConversationStreamChunkEnvelope> {
    const live =
      this.pubSub.asyncIterableIterator<ConversationStreamChunkEnvelope>(
        conversationStreamTopic(conversationId),
      );
    const buffered = [...(this.buffers.get(conversationId) ?? [])];

    return this.replayThenLive(buffered, live);
  }

  private async *replayThenLive(
    buffered: ReadonlyArray<ConversationStreamChunkPayload>,
    live: AsyncIterator<ConversationStreamChunkEnvelope>,
  ): AsyncGenerator<ConversationStreamChunkEnvelope> {
    for (const chunk of buffered) {
      yield { [CONVERSATION_STREAM_CHUNK_FIELD]: chunk };
    }

    // Delegate to the live PubSub iterator. `yield*` forwards a consumer
    // `.return()` (graphql-ws unsubscribe) to `live`, tearing down the
    // underlying PubSub subscription.
    const liveIterable: AsyncIterable<ConversationStreamChunkEnvelope> = {
      [Symbol.asyncIterator]: () => live,
    };
    yield* liveIterable;
  }

  /**
   * Abort an in-flight stream for a conversation. Returns whether one was aborted.
   */
  cancel(conversationId: string): boolean {
    const controller = this.controllers.get(conversationId);
    if (!controller) {
      return false;
    }
    controller.abort();
    return true;
  }

  /**
   * @description True while a turn for `conversationId` is live and not yet
   * aborted. The start mutation refuses a second turn while this holds, so two
   * turns never interleave in one conversation. An aborted controller counts as
   * free: a cancel followed by an immediate start (the composer's "Send now")
   * must not be refused while the cancelled turn is still unwinding.
   */
  hasActiveTurn(conversationId: string): boolean {
    const controller = this.controllers.get(conversationId);

    return controller !== undefined && !controller.signal.aborted;
  }

  /**
   * @description The turn `conversationId` is running, or null when none is live
   * (same rule as {@link hasActiveTurn}). Callers must ownership-check the
   * conversation first: this map is process-wide.
   */
  getActiveTurn(conversationId: string): ActiveConversationTurn | null {
    const controller = this.controllers.get(conversationId);
    if (controller === undefined || controller.signal.aborted) {
      return null;
    }

    return this.turnsByController.get(controller) ?? null;
  }

  /**
   * Kick off a streaming completion. Fire-and-forget; errors are logged, never thrown.
   */
  start(run: StartConversationStreamRun): void {
    // Register the ephemeral owner BEFORE the async stream begins so the
    // subscription (which the client only opens after the start mutation
    // returns) can always authorize the owner — no race with `runStream`.
    if (!run.persist) {
      this.ephemeralOwners.set(run.conversationId, run.userId);
    }
    void this.runStream(run);
  }

  /**
   * True when a Private-mode stream for `conversationId` is owned by `userId`.
   * The subscription resolver calls this to authorize an ephemeral stream that
   * has no DB row to ownership-check against.
   */
  isEphemeralOwner(userId: string, conversationId: string): boolean {
    return this.ephemeralOwners.get(conversationId) === userId;
  }

  /**
   * Drive the stream to completion. Always resolves; failures surface as a terminal error chunk.
   */
  async runStream(run: StartConversationStreamRun): Promise<void> {
    const controller = new AbortController();
    this.controllers.set(run.conversationId, controller);
    this.turnsByController.set(controller, {
      assistantMessageId: run.assistantMessageId,
      startedAt: new Date(),
    });

    // A new turn starts a fresh replay buffer (and cancels any pending eviction
    // of the previous turn's buffer).
    this.resetBuffer(run.conversationId);

    let accumulated = '';
    let sortOrder = 0;
    let sessionPersisted = false;

    // The prompt first, buffered like any chunk, so every tab on the
    // conversation (and a late subscriber's replay) shows what started the turn.
    if (run.userMessage !== null) {
      await this.publishChunk({
        conversationId: run.conversationId,
        delta: run.userMessage.content,
        done: false,
        error: null,
        id: randomUUID(),
        kind: USER_MESSAGE_CHUNK_KIND,
        messageId: run.assistantMessageId,
        metadataJson: JSON.stringify({ userMessageId: run.userMessage.id }),
        sortOrder,
      });
      sortOrder += 1;
    }
    // Error the backend reported on its terminal chunk (claude gates this on
    // `is_error`); forwarded onto the published done chunk instead of dropped.
    let terminalError: string | null = null;
    // Usage limit the backend flagged on its terminal chunk (a limited
    // subscription account); published as the terminal `metadataJson` marker.
    let terminalUsageLimit: UsageLimit | null = null;

    // Non-text events (thinking/tool/usage/session) collected for persistence
    // into the assistant message's tool_metadata on completion, plus a `text`
    // marker where each text segment starts in the body.
    const toolEvents: Array<Record<string, unknown>> = [];
    // False until text arrives, and again after any non-text chunk: the next
    // text delta then starts a new segment.
    let textSegmentOpen = false;

    // Cursor mints its chat session by spawning `cursor-agent create-chat`
    // (~2s). We do it HERE — in the fire-and-forget stream — rather than in the
    // start mutation so the mutation returns the assistant id immediately and
    // the composer stays responsive; the client's subscription is already live
    // to show progress and surface a mint failure. claude mints a UUID instantly
    // and opencode mints mid-stream, so only cursor needs this pre-spawn step.
    // A persisted session (later turns) already carries a non-null id here and
    // skips the mint entirely. Under ACP routing the mint is skipped too: the
    // ACP server cannot load a create-chat id, so it would mint its own session
    // anyway and the ~2s create-chat spawn is pure waste.
    let sessionId = run.sessionId;
    const needsCursorMint =
      run.backend === CURSOR_BACKEND && !isAcpChatEnabled(CURSOR_BACKEND);
    if (needsCursorMint && (sessionId === null || sessionId === '')) {
      // Liveness ping so the composer shows "Waiting for {model}…" during the
      // mint instead of sitting idle. Ephemeral: never buffered or persisted.
      await this.publishEphemeralChunk({
        conversationId: run.conversationId,
        delta: '',
        done: false,
        error: null,
        id: randomUUID(),
        kind: CONVERSATION_STREAM_CHUNK_KINDS.keepalive,
        messageId: run.assistantMessageId,
        metadataJson: run.model ? JSON.stringify({ model: run.model }) : null,
        sortOrder,
      });

      try {
        sessionId = await this.mintCursorSessionWithRetry(
          run,
          controller.signal,
        );
      } catch (error: unknown) {
        const message = toErrorMessage(error);
        this.logger.error(`conversation-stream cursor mint failed: ${message}`);
        // Surface the mint failure as a terminal stream error the client can
        // display and retry — never a silent hang. Buffered, so a late
        // subscriber still replays it.
        await this.publishChunk({
          conversationId: run.conversationId,
          delta: '',
          done: true,
          // Actionable, ANSI-stripped copy for the classified failure, with
          // the raw message kept as a detail line so a misclassification never
          // costs the user their only diagnostic.
          error: composeCursorStartupErrorText(message),
          id: randomUUID(),
          kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
          messageId: run.assistantMessageId,
          metadataJson: null,
          sortOrder,
        });
        this.releaseController(run.conversationId, controller);
        return;
      }
    }

    const backend: ConversationBackend =
      CLI_BACKENDS[run.backend] ?? openAiConversationBackend;

    let additionalDirectories: typeof run.additionalDirectories | undefined;
    if (run.additionalDirectories.length > 0) {
      additionalDirectories = run.additionalDirectories;
    }

    const backendRun: ConversationBackendRun = {
      additionalDirectories,
      attachments: run.attachments.length > 0 ? run.attachments : undefined,
      baseUrl: run.baseUrl ?? undefined,
      cwd: run.cwd ?? undefined,
      fileMentions: run.fileMentions.length > 0 ? run.fileMentions : undefined,
      mcpEnv: run.mcpEnv ?? undefined,
      mcpServers: run.mcpServers ?? undefined,
      messages: run.messages,
      model: run.model,
      permissionMode: run.permissionMode ?? undefined,
      reasoning: run.reasoning ?? undefined,
      resumeSession: run.resumeSession,
      serviceTier: run.serviceTier ?? undefined,
      sessionId: sessionId ?? undefined,
      signal: controller.signal,
      systemPrompt: run.systemPrompt ?? undefined,
    };

    // Idle-timeout backstop: the single choke point that terminates ANY backend
    // server-side — including one that ignores its AbortSignal (a wedged HTTP
    // endpoint) — when no chunk has arrived for `idleMs`. Sits above the CLI
    // backends' own idle timeout so their cleaner self-terminated terminal chunk
    // wins first; this only fires for a truly stalled turn. Idle-only, no
    // wall-clock cap. `withIdleTimeout` ends the stream (aborting the backend)
    // when idle, so the `for await` below always terminates.
    const idleMs = resolveChatIdleTimeoutMs();
    let timedOut = false;
    const guarded = this.withIdleTimeout(
      backend.stream(backendRun),
      idleMs,
      () => {
        timedOut = true;
        controller.abort();
      },
    );

    try {
      for await (const chunk of guarded) {
        // Keepalive chunks are pure liveness: a spawned CLI backend emitted
        // stdout that mapped to no chunk (plugin startup hooks, status/rate-limit
        // events, a slow first token). Reaching this loop at all has already
        // reset the idle backstop above (any yielded chunk does), which is their
        // sole purpose — so drop them here, before publish/persist/buffer, so
        // they never pollute the transcript or token accounting.
        if (
          !chunk.done &&
          chunk.kind === CONVERSATION_STREAM_CHUNK_KINDS.keepalive
        ) {
          // Surface keepalive as a live-only phase ping so the client can read
          // "Waiting for {model}…" during the pre-content gap. It is published
          // but NEVER buffered/persisted and does NOT consume a `sortOrder`, so
          // it stays out of the transcript, token accounting, and replay — its
          // only effect beyond resetting the idle backstop above.
          await this.publishEphemeralChunk({
            conversationId: run.conversationId,
            delta: '',
            done: false,
            error: null,
            id: randomUUID(),
            kind: CONVERSATION_STREAM_CHUNK_KINDS.keepalive,
            messageId: run.assistantMessageId,
            metadataJson: run.model
              ? JSON.stringify({ model: run.model })
              : null,
            sortOrder,
          });
          continue;
        }

        if (chunk.done) {
          // A terminal chunk can still carry token accounting — claude and
          // cursor-agent ride their usage on the `done:true` chunk (kind
          // `usage`, metadata `{ usage, modelUsage, totalCostUsd, result }`).
          // Re-emit it as a discrete usage chunk that is buffered, published,
          // AND collected into `toolEvents` so both the live stream and the
          // persisted turn keep the counts (previously this metadata was
          // dropped when the loop broke). opencode reports usage mid-stream
          // (done:false) so it already flows through below — unaffected.
          if (chunk.metadata !== undefined) {
            // A terminal error rides the persisted usage payload too, so a
            // reloaded turn still shows why it stopped (the live terminal
            // chunk below is never persisted).
            const hasError = chunk.error !== undefined && chunk.error !== null;
            const metadata = hasError
              ? { ...chunk.metadata, error: chunk.error }
              : chunk.metadata;
            toolEvents.push({
              delta: chunk.delta,
              kind: CONVERSATION_STREAM_CHUNK_KINDS.usage,
              metadata,
            });

            await this.publishChunk({
              conversationId: run.conversationId,
              delta: chunk.delta,
              done: false,
              error: null,
              id: randomUUID(),
              kind: CONVERSATION_STREAM_CHUNK_KINDS.usage,
              messageId: run.assistantMessageId,
              metadataJson: JSON.stringify(chunk.metadata),
              sortOrder,
            });

            sortOrder += 1;
          }

          terminalError = chunk.error ?? null;
          terminalUsageLimit = readUsageLimit(chunk.metadata?.usageLimit);
          break;
        }

        // Assistant text accumulates into the persisted message body; non-text
        // events are collected and persisted into tool_metadata on completion.
        // A new text segment carries its paragraph break in its first delta,
        // live and persisted alike, so a replayed body slices into exactly
        // the segments the live turn showed.
        let delta = chunk.delta;
        if (chunk.kind === CONVERSATION_STREAM_CHUNK_KINDS.text) {
          if (!textSegmentOpen && delta !== '') {
            toolEvents.push({
              delta: '',
              kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
              metadata: { [TEXT_SEGMENT_OFFSET_KEY]: accumulated.length },
            });
            delta = paragraphBreakBefore(accumulated) + delta;
            textSegmentOpen = true;
          }
          accumulated += delta;
        } else {
          toolEvents.push({
            delta: chunk.delta,
            kind: chunk.kind,
            metadata: chunk.metadata ?? null,
          });
          textSegmentOpen = false;
        }

        // Persist a CLI-minted session id the first time the backend surfaces
        // one that differs from what we passed in (opencode mints it on the
        // first run). Cursor/claude echo the id we already hold → no-op.
        if (
          !sessionPersisted &&
          chunk.kind === CONVERSATION_STREAM_CHUNK_KINDS.session
        ) {
          sessionPersisted = true;
          await this.maybePersistMintedSession(run, chunk.metadata);
        }

        let chunkMetadataJson: string | null = null;
        if (chunk.metadata !== undefined) {
          chunkMetadataJson = JSON.stringify(chunk.metadata);
        }

        await this.publishChunk({
          conversationId: run.conversationId,
          delta,
          done: false,
          error: null,
          id: randomUUID(),
          kind: chunk.kind,
          messageId: run.assistantMessageId,
          metadataJson: chunkMetadataJson,
          sortOrder: sortOrder,
        });

        sortOrder += 1;
      }

      // Persist whatever streamed (a timed-out turn keeps its partial output),
      // then publish the terminal chunk. On idle timeout it carries a clear
      // message + the retryable marker so the client can auto-retry; a normal
      // completion forwards any backend terminalError with no marker.
      const persistedSortOrder = await this.persistAssistant(
        run,
        accumulated,
        toolEvents,
      );

      if (!timedOut && terminalError === null && persistedSortOrder !== null) {
        await this.persistSeenThrough(run, persistedSortOrder);
      }

      const timeoutError = `The response timed out after ${Math.round(idleMs / 1000)}s with no activity.`;
      await this.publishChunk({
        conversationId: run.conversationId,
        delta: '',
        done: true,
        error: timedOut ? timeoutError : terminalError,
        id: randomUUID(),
        kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
        messageId: run.assistantMessageId,
        metadataJson: terminalMetadataJson(timedOut, terminalUsageLimit),
        sortOrder: sortOrder,
      });
    } catch (error: unknown) {
      const message = toErrorMessage(error);
      this.logger.error(`conversation-stream failed: ${message}`);

      // Persist whatever streamed before the failure so the turn is not lost.
      if (accumulated.length > 0 || toolEvents.length > 0) {
        await this.persistAssistant(run, accumulated, toolEvents);
      }

      await this.publishChunk({
        conversationId: run.conversationId,
        delta: '',
        done: true,
        error: message,
        id: randomUUID(),
        kind: CONVERSATION_STREAM_CHUNK_KINDS.text,
        messageId: run.assistantMessageId,
        metadataJson: null,
        sortOrder: sortOrder,
      });
    } finally {
      this.releaseController(run.conversationId, controller);
    }
  }

  /**
   * @description Drop `controller` from the live map only if it is still the
   * registered one. A cancelled turn unwinds after the next turn has already
   * registered its own controller; deleting by key alone would orphan that
   * newer turn, making it uncancellable and invisible to {@link hasActiveTurn}.
   */
  private releaseController(
    conversationId: string,
    controller: AbortController,
  ): void {
    if (this.controllers.get(conversationId) === controller) {
      this.controllers.delete(conversationId);
    }
  }

  /**
   * Re-yield a backend stream, but end it (after invoking `onIdle`) if no chunk
   * arrives within `idleMs`. Each `.next()` is raced against a fresh idle timer
   * that resets on every delivered chunk; on idle it calls `onIdle` (which
   * aborts the backend) and returns, so the consuming `for await` terminates
   * even against a backend that ignores its AbortSignal. The timer is always
   * cleared, and the source iterator's `return()` runs in `finally` (its own
   * cleanup, e.g. CLI teardown) on idle, on the consumer breaking, and on normal
   * exhaustion. `Promise.race` attaches a handler to the losing `.next()` arm so
   * a later backend rejection can never surface as an unhandled rejection.
   */
  private async *withIdleTimeout(
    source: AsyncIterable<ConversationStreamChunk>,
    idleMs: number,
    onIdle: () => void,
  ): AsyncGenerator<ConversationStreamChunk> {
    const iterator = source[Symbol.asyncIterator]();

    try {
      while (true) {
        let idleTimer: NodeJS.Timeout | undefined;
        const idle = new Promise<'idle'>((resolve) => {
          idleTimer = setTimeout(() => resolve('idle'), idleMs);
          idleTimer.unref();
        });

        let outcome: IteratorResult<ConversationStreamChunk> | 'idle';
        try {
          // Racing next() against the idle timer is the whole point of this
          // backstop; the sequential await is intentional.
          // eslint-disable-next-line no-await-in-loop -- sequential by design: each next() is raced against the idle timer
          outcome = await Promise.race([iterator.next(), idle]);
        } finally {
          if (idleTimer !== undefined) {
            clearTimeout(idleTimer);
          }
        }

        if (outcome === 'idle') {
          onIdle();
          return;
        }
        if (outcome.done === true) {
          return;
        }
        yield outcome.value;
      }
    } finally {
      void iterator.return?.(undefined)?.catch(() => undefined);
    }
  }

  /**
   * Mint a fresh cursor-agent chat session and persist its id so later turns
   * resume it. Spawns `cursor-agent create-chat` (internally bounded by
   * DEFAULT_SESSION_TIMEOUT_MS). Called lazily from {@link runStream} on the
   * first cursor turn so the ~2s spawn never blocks the start mutation; the
   * caller surfaces a throw as a terminal stream error. Private mode
   * (persist=false) mints an ephemeral session and skips persistence.
   */
  /**
   * Mint with a bounded retry. A cold cursor start fails transiently often
   * enough that a dead turn on the first stumble is the wrong default, but a
   * failure the user must fix (expired login, missing binary) must NOT be
   * retried — that only doubles the wait before they see the message they need.
   *
   * Bounded at {@link CURSOR_MINT_MAX_ATTEMPTS} so a persistently broken cursor
   * cannot turn one turn into a retry storm.
   */
  private async mintCursorSessionWithRetry(
    run: StartConversationStreamRun,
    signal: AbortSignal,
  ): Promise<string> {
    let lastError: unknown;

    /* eslint-disable no-await-in-loop -- retries are sequential by definition:
       attempt N+1 must not start until attempt N has failed and its backoff has
       elapsed. Parallelizing them would spawn every attempt at once, which is
       the retry storm this cap exists to prevent. */
    for (let attempt = 1; attempt <= CURSOR_MINT_MAX_ATTEMPTS; attempt += 1) {
      // Cold-vs-warm mint timing is the most useful signal for the first-chat
      // startup failures, so it is logged on every attempt — not only on failure.
      const startedAt = Date.now();
      this.logger.log(
        `conversation-stream cursor mint start conversationId=${run.conversationId} cwd=${run.cwd} attempt=${attempt}/${CURSOR_MINT_MAX_ATTEMPTS}`,
      );

      try {
        const sessionId = await this.mintCursorSession(run, signal);
        this.logger.log(
          `conversation-stream cursor mint ok conversationId=${run.conversationId} elapsedMs=${Date.now() - startedAt} attempt=${attempt}`,
        );
        return sessionId;
      } catch (error: unknown) {
        lastError = error;
        // The thrown message already carries the redacted stdout/stderr, the
        // binary, and the cwd; add the conversation, the attempt, and our own
        // elapsed measurement.
        const message = toErrorMessage(error);
        const kind = classifyCursorFailure(message);
        this.logger.error(
          `conversation-stream cursor mint failed conversationId=${run.conversationId} elapsedMs=${Date.now() - startedAt} attempt=${attempt}/${CURSOR_MINT_MAX_ATTEMPTS} kind=${kind} ${message}`,
        );

        const canRetry =
          attempt < CURSOR_MINT_MAX_ATTEMPTS &&
          isRetryableCursorFailure(kind) &&
          !signal.aborted;

        if (!canRetry) {
          break;
        }

        await new Promise((resolve) =>
          setTimeout(resolve, CURSOR_MINT_RETRY_DELAY_MS),
        );
      }
    }

    /* eslint-enable no-await-in-loop */

    throw lastError;
  }

  private async mintCursorSession(
    run: StartConversationStreamRun,
    signal: AbortSignal,
  ): Promise<string> {
    if (run.cwd === null || run.cwd === '') {
      throw new Error('The cursor-agent backend requires a cwd.');
    }

    const sessionId = await createCursorAgentSession({ cwd: run.cwd, signal });

    if (run.persist) {
      try {
        await this.conversations.updateMetadata(run.conversationId, {
          [sessionMetadataKey(run.backend)]: sessionId,
        });
      } catch (error: unknown) {
        // A metadata-write failure must not drop the freshly minted session for
        // this turn: log and run with the id we hold (a later turn re-mints).
        const message = toErrorMessage(error);
        this.logger.error(
          `conversation-stream cursor session persist failed: ${message}`,
        );
      }
    }

    return sessionId;
  }

  /**
   * Persist a session id the CLI minted mid-stream (opencode) into
   * `conversation.metadata[<backend>SessionId]`, so the next turn resumes it.
   * A no-op when the surfaced id matches the one we already passed in
   * (cursor/claude) or is absent. Failures are logged, never thrown — a
   * metadata write must not kill an in-flight stream.
   */
  private async maybePersistMintedSession(
    run: StartConversationStreamRun,
    metadata: Readonly<Record<string, unknown>> | undefined,
  ): Promise<void> {
    // Private mode keeps no conversation row, so there is nowhere to persist a
    // CLI-minted session id (and the next Private turn mints its own anyway).
    if (!run.persist) {
      return;
    }

    const minted = metadata?.['sessionId'];
    if (
      typeof minted !== 'string' ||
      minted === '' ||
      minted === run.sessionId
    ) {
      return;
    }

    try {
      await this.conversations.updateMetadata(run.conversationId, {
        [sessionMetadataKey(run.backend)]: minted,
      });
    } catch (error: unknown) {
      const message = toErrorMessage(error);
      this.logger.error(
        `conversation-stream session persist failed: ${message}`,
      );
    }
  }

  private async persistAssistant(
    run: StartConversationStreamRun,
    content: string,
    toolEvents: ReadonlyArray<Record<string, unknown>>,
  ): Promise<number | null> {
    // Private mode (persist=false) never writes the assistant message or the
    // model snapshot — the turn is ephemeral. The stream still emitted every
    // chunk to the live subscriber above; only the DB write is skipped.
    if (!run.persist) {
      return null;
    }

    let persistedSortOrder: number | null = null;

    try {
      // Text markers alone are not worth a timeline: a plain text turn keeps
      // null tool_metadata and its flat-body rendering.
      const hasNonTextEvent = toolEvents.some(
        (event) => event.kind !== CONVERSATION_STREAM_CHUNK_KINDS.text,
      );
      const toolMetadata = hasNonTextEvent ? { events: [...toolEvents] } : null;

      const [appended] = await this.messages.appendMessages(
        run.userId,
        run.conversationId,
        [
          {
            content,
            id: run.assistantMessageId,
            role: 'assistant',
            toolMetadata,
          },
        ],
      );

      persistedSortOrder = appended?.sortOrder ?? null;

      await this.conversations.updateModelSnapshot(run.conversationId, {
        modelName: run.model,
        modelProvider: run.provider,
      });
    } catch (error: unknown) {
      const isError = error instanceof Error;
      const message = isError ? error.message : String(error);

      this.logger.error(`conversation-stream persist failed: ${message}`);
    }

    // Durable per-turn token usage — separate from the message write so a usage
    // failure never blocks (or is blocked by) message persistence. Also gated on
    // run.persist (Private turns write nothing).
    await this.persistTurnUsage(run, toolEvents);

    return persistedSortOrder;
  }

  /**
   * Record the highest message sortOrder this backend has now seen in
   * `conversation.metadata[<backend>SeenThroughSortOrder]`, so a later backend
   * switch can hand over only what it missed. Persisted turns only; failures
   * are logged, never thrown.
   */
  private async persistSeenThrough(
    run: StartConversationStreamRun,
    sortOrder: number,
  ): Promise<void> {
    if (!run.persist) {
      return;
    }

    try {
      await this.conversations.updateMetadata(run.conversationId, {
        [seenThroughMetadataKey(run.backend)]: sortOrder,
      });
    } catch (error: unknown) {
      const message = toErrorMessage(error);
      this.logger.error(
        `conversation-stream seen-through persist failed: ${message}`,
      );
    }
  }

  /**
   * Fold the turn's `usage`-kind events through the shared normalizer into ONE
   * {@link NormalizedTokenUsage} (summing opencode's multiple mid-stream chunks;
   * an identity passthrough for single-terminal backends) and write a single
   * `agent_token_usage` row, stamped with the agent account the turn was billed
   * to (null when unidentified). Nothing is written for a Private turn, when no
   * backend reported usage, or when the folded usage carries no counts.
   * Fire-and-forget: failures are logged, never thrown into the stream.
   */
  private async persistTurnUsage(
    run: StartConversationStreamRun,
    toolEvents: ReadonlyArray<Record<string, unknown>>,
  ): Promise<void> {
    if (!run.persist) {
      return;
    }

    try {
      const folded = toolEvents
        .filter((event) => event.kind === CONVERSATION_STREAM_CHUNK_KINDS.usage)
        .reduce<NormalizedTokenUsage>(
          (accumulated, event) =>
            sumUsage(accumulated, normalizeUsage(event.metadata)),
          {},
        );

      if (!hasUsageCounts(folded)) {
        return;
      }

      // CLI backends spawn from the server's own env (scrubbed per driver), so
      // that is the env whose login billed this turn.
      const agentAccountId = await this.accountStamping.stampForRun(
        run.userId,
        run.backend,
        process.env,
      );

      await this.tokenUsage.recordTurnUsage({
        agentAccountId,
        conversationId: run.conversationId,
        messageId: run.assistantMessageId,
        model: folded.model ?? run.model,
        provider: (run.provider ?? run.backend).toLowerCase(),
        source: AGENT_TOKEN_USAGE_SOURCES.CHAT,
        usage: folded,
        userId: run.userId,
      });
    } catch (error: unknown) {
      const message = toErrorMessage(error);

      this.logger.error(`conversation-stream usage persist failed: ${message}`);
    }
  }

  private async publishChunk(
    chunk: ConversationStreamChunkPayload,
  ): Promise<void> {
    // Buffer before publishing so a subscriber attaching mid-publish still finds
    // the chunk in the replay snapshot.
    this.recordChunk(chunk);

    try {
      await this.pubSub.publish(conversationStreamTopic(chunk.conversationId), {
        [CONVERSATION_STREAM_CHUNK_FIELD]: chunk,
      });
    } catch (error: unknown) {
      const isError = error instanceof Error;
      const message = isError ? error.message : String(error);

      this.logger.error(`conversation-stream publish failed: ${message}`);
    }
  }

  /**
   * Publish a live-only chunk WITHOUT buffering it for replay. Used for
   * `keepalive` phase pings: ephemeral liveness a late subscriber has no need to
   * replay, and which must never enter the transcript or token accounting.
   */
  private async publishEphemeralChunk(
    chunk: ConversationStreamChunkPayload,
  ): Promise<void> {
    try {
      await this.pubSub.publish(conversationStreamTopic(chunk.conversationId), {
        [CONVERSATION_STREAM_CHUNK_FIELD]: chunk,
      });
    } catch (error: unknown) {
      const isError = error instanceof Error;
      const message = isError ? error.message : String(error);

      this.logger.error(
        `conversation-stream keepalive publish failed: ${message}`,
      );
    }
  }

  /** Append a chunk to the conversation's replay buffer; evict after the terminal chunk. */
  private recordChunk(chunk: ConversationStreamChunkPayload): void {
    const buffer = this.buffers.get(chunk.conversationId) ?? [];
    buffer.push(chunk);
    this.buffers.set(
      chunk.conversationId,
      this.boundBuffer(chunk.conversationId, buffer),
    );

    if (chunk.done) {
      this.scheduleEviction(chunk.conversationId);
    }
  }

  /**
   * Keep a buffer bounded without losing the reply's beginning: fold text
   * deltas first, and only past the hard cap drop the oldest chunks.
   */
  private boundBuffer(
    conversationId: string,
    buffer: ConversationStreamChunkPayload[],
  ): ConversationStreamChunkPayload[] {
    const threshold =
      this.compactionThresholds.get(conversationId) ?? BUFFER_COMPACT_AT_CHUNKS;
    if (buffer.length <= threshold) {
      return buffer;
    }

    const compacted = compactReplayChunks(buffer, BUFFER_COMPACT_KEEP_TAIL);
    this.compactionThresholds.set(
      conversationId,
      Math.max(BUFFER_COMPACT_AT_CHUNKS, compacted.length * 2),
    );
    if (compacted.length <= BUFFER_HARD_MAX_CHUNKS) {
      return compacted;
    }

    this.logger.warn(
      `conversation-stream replay buffer over ${BUFFER_HARD_MAX_CHUNKS} chunks after compaction; dropping the oldest`,
    );

    return compacted.slice(compacted.length - BUFFER_HARD_MAX_CHUNKS);
  }

  /** Reset the replay buffer for a new turn and cancel any pending eviction. */
  private resetBuffer(conversationId: string): void {
    const timer = this.evictionTimers.get(conversationId);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.evictionTimers.delete(conversationId);
    }
    this.buffers.set(conversationId, []);
    this.compactionThresholds.delete(conversationId);
  }

  /** Evict a finished turn's buffer after a grace window for late subscribers. */
  private scheduleEviction(conversationId: string): void {
    const existing = this.evictionTimers.get(conversationId);
    if (existing !== undefined) {
      clearTimeout(existing);
    }

    const timer = setTimeout(() => {
      this.buffers.delete(conversationId);
      this.compactionThresholds.delete(conversationId);
      this.evictionTimers.delete(conversationId);
      // A Private-mode owner entry lives exactly as long as its replay buffer.
      this.ephemeralOwners.delete(conversationId);
    }, BUFFER_GRACE_MS);
    timer.unref();

    this.evictionTimers.set(conversationId, timer);
  }
}
