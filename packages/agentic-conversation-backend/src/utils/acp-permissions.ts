/**
 * ACP permission handling. Answers `session/request_permission` requests from the composer's
 * permission posture, with no human in the loop. This mirrors the headless CLI
 * adapters exactly — every mode still allows the injected managed MCP servers,
 * `fullAccess` allows everything, `autoAcceptEdits` also allows edits — so
 * routing a backend through ACP never widens or narrows what a turn may do.
 *
 * `supervised` is the exception: acp.ts does not call this for it (managed MCP
 * tools aside) but surfaces the request in chat as a `permission_request` chunk
 * and waits for a human via the permission broker. This function still answers
 * `supervised` like the no-mode default for managed servers.
 *
 * Whether a request is raised at all is the agent's call, and it varies by
 * agent and mode: cursor's `agent` mode applies file edits without asking and
 * asks only for MCP tools.
 */

import type {
  PermissionOptionKind,
  RequestPermissionRequest,
  RequestPermissionResponse,
} from '@agentclientprotocol/sdk';

import type { ConversationPermissionModesValue } from '../types/conversation-backend.ts';
import { CONVERSATION_PERMISSION_MODES } from '../types/conversation-backend.ts';

/** @description Tool kinds `autoAcceptEdits` allows without asking. */
const EDIT_TOOL_KINDS: ReadonlySet<string> = new Set([
  'delete',
  'edit',
  'move',
  'read',
  'search',
]);

/**
 * @description True when the tool belongs to one of the run's managed MCP servers. ACP has
 * no structured server field on a permission request, so this matches the
 * agent's title, which leads with the server name (cursor:
 * `ot-echo-ot_echo: ot_echo`).
 */
export function isManagedMcpTool(
  title: string | null | undefined,
  managedServerNames: readonly string[],
): boolean {
  if (title === null || title === undefined) {
    return false;
  }

  return managedServerNames.some((name) => title.startsWith(name));
}

/** @description Pick the option of the wanted kind; `cancelled` when the agent offered none. */
function select(
  request: RequestPermissionRequest,
  kind: PermissionOptionKind,
): RequestPermissionResponse {
  const option = request.options.find((candidate) => candidate.kind === kind);
  if (option === undefined) {
    return { outcome: { outcome: 'cancelled' } };
  }

  return { outcome: { optionId: option.optionId, outcome: 'selected' } };
}

/**
 * @description Decide a permission request for a run. Grants are always `allow_once`, never
 * `allow_always`, so a turn can never persist a grant into the agent's config.
 *
 * @public
 */
export function decideAcpPermission(
  request: RequestPermissionRequest,
  permissionMode: ConversationPermissionModesValue | undefined,
  managedServerNames: readonly string[],
): RequestPermissionResponse {
  if (permissionMode === CONVERSATION_PERMISSION_MODES.fullAccess) {
    return select(request, 'allow_once');
  }

  if (isManagedMcpTool(request.toolCall.title, managedServerNames)) {
    return select(request, 'allow_once');
  }

  const kind = request.toolCall.kind ?? 'other';
  const allowEdits =
    permissionMode === CONVERSATION_PERMISSION_MODES.autoAcceptEdits;
  if (allowEdits && EDIT_TOOL_KINDS.has(kind)) {
    return select(request, 'allow_once');
  }

  return select(request, 'reject_once');
}

/** @description Option kinds that refuse the call. */
const REFUSING_OPTION_KINDS: ReadonlySet<PermissionOptionKind> = new Set([
  'reject_always',
  'reject_once',
]);

/**
 * @description True when `response` refuses the call `request` asked about: a `cancelled`
 * outcome, or a selected option of a `reject_*` kind.
 *
 * @public
 */
export function isRefusal(
  request: RequestPermissionRequest,
  response: RequestPermissionResponse,
): boolean {
  const { outcome } = response;
  if (outcome.outcome !== 'selected') {
    return true;
  }

  const chosen = request.options.find((option) => {
    return option.optionId === outcome.optionId;
  });

  return chosen !== undefined && REFUSING_OPTION_KINDS.has(chosen.kind);
}

const CANCELLED: RequestPermissionResponse = {
  outcome: { outcome: 'cancelled' },
};

/** @description Option kinds that persist a rule into the agent's own config. */
const PERSISTENT_OPTION_KINDS: ReadonlySet<PermissionOptionKind> = new Set([
  'allow_always',
  'reject_always',
]);

/**
 * @description The options a human is offered in chat for `request`. The `*_always` kinds
 * are dropped: picking one makes the agent write a durable rule into its own
 * config (cursor appends the command to `~/.cursor/cli-config.json`), a change
 * outside OpenThrottle that outlives the conversation and that the card cannot
 * show or undo — the same reason {@link decideAcpPermission} never grants it.
 * Falls back to everything offered if the agent sent only persistent kinds,
 * so a request is never left unanswerable.
 *
 * @public
 */
export function humanPermissionOptions(
  request: RequestPermissionRequest,
): RequestPermissionRequest['options'] {
  const offered = request.options.filter((option) => {
    return !PERSISTENT_OPTION_KINDS.has(option.kind);
  });

  return offered.length > 0 ? offered : request.options;
}

/**
 * @description A human's answer, restricted to what {@link humanPermissionOptions} offered:
 * an option id the card never showed (a stale or hand-crafted client sending
 * the agent's `allow_always` id) settles as cancelled instead of reaching the
 * agent.
 *
 * @public
 */
export function restrictToOffered(
  response: RequestPermissionResponse,
  offered: RequestPermissionRequest['options'],
): RequestPermissionResponse {
  const { outcome } = response;
  if (outcome.outcome !== 'selected') {
    return response;
  }

  const isOffered = offered.some((option) => {
    return option.optionId === outcome.optionId;
  });

  return isOffered ? response : CANCELLED;
}

/**
 * Broker: rendezvous between an ACP `session/request_permission` (the agent blocks
 * until the client answers) and a human's decision arriving later through the
 * `respondToConversationPermission` mutation.
 *
 * The registry is module-level and in-memory: it assumes the process that runs
 * the turn is the process that receives the mutation (a single server process).
 * A multi-instance deployment would need to route the answer to the owning
 * instance, or move this state into a shared store.
 */

const pending = new Map<
  string,
  (response: RequestPermissionResponse) => void
>();

/**
 * @description Wait for a human to answer permission request `requestId`. Settles as
 * cancelled when `signal` aborts (the turn was cancelled), so a pending request
 * never outlives its turn.
 */
export function awaitAcpPermission(
  requestId: string,
  signal: AbortSignal | undefined,
): Promise<RequestPermissionResponse> {
  return new Promise<RequestPermissionResponse>((resolve) => {
    const settle = (response: RequestPermissionResponse): void => {
      signal?.removeEventListener('abort', onAbort);
      pending.delete(requestId);
      resolve(response);
    };
    const onAbort = (): void => {
      settle(CANCELLED);
    };

    pending.set(requestId, settle);
    if (signal?.aborted === true) {
      onAbort();
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * @description Answer a pending permission request: `optionId` selects one of the options
 * the agent offered, `null` cancels. Returns false for an unknown or already
 * settled id.
 *
 * @public
 */
export function resolveAcpPermission(
  requestId: string,
  optionId: string | null,
): boolean {
  const settle = pending.get(requestId);
  if (settle === undefined) {
    return false;
  }

  settle(
    optionId === null
      ? CANCELLED
      : { outcome: { optionId, outcome: 'selected' } },
  );
  return true;
}
