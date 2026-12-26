/**
 * Pure, isomorphic (Node + browser safe) normalization of the heterogeneous
 * token-accounting metadata each conversation backend emits into one canonical
 * {@link NormalizedTokenUsage} shape. This is the SINGLE home of the normalizer:
 * the server persistence path (`ConversationStreamService`) and the chat UI
 * (`@openthrottle/react-router-chat`) both import it, so identical normalization
 * runs everywhere. No node built-ins, no React, no DOM — safe on both sides.
 *
 * Token accounting is best-effort: no backend reports the same fields, so every
 * extractor tolerates missing/partial/garbage input and returns an object with
 * only the fields it could resolve — never throwing, never inventing zeros.
 *
 * Known backend shapes (see `openthrottle-agentic-utils` backend `events.ts`):
 * - claude: `{ usage: { input_tokens, output_tokens, cache_read_input_tokens,
 *   cache_creation_input_tokens }, modelUsage, totalCostUsd }` (snake_case)
 * - cursor-agent: `{ usage: { inputTokens, outputTokens, ... } }` (camelCase)
 * - codex / grok: `{ usage: { ... } }` single terminal
 * - opencode: `{ tokens: { total, input, output, reasoning, cache: { read, write } }, cost }`
 *   emitted mid-stream per `step_finish` (MULTIPLE per turn → summed via {@link sumUsage})
 * - openai / others: OpenAI-style `{ prompt_tokens, completion_tokens, total_tokens }` or absent
 */

import { isRecord } from '@openthrottle/nodejs-utils';

/**
 * @description Normalized, best-effort token accounting for a single turn (or a cumulative
 * session total). Every field is optional: backends report wildly different
 * subsets, and an absent field means "not reported by this backend" — never
 * zero. Produced by {@link normalizeUsage} and accumulated by {@link sumUsage}.
 *
 * @public
 */
export interface NormalizedTokenUsage {
  /** Tokens served from the prompt cache (claude `cache_read_input_tokens`, opencode `cache.read`). */
  readonly cacheReadTokens?: number;
  /** Tokens written to the prompt cache (claude `cache_creation_input_tokens`, opencode `cache.write`). */
  readonly cacheWriteTokens?: number;
  /**
   * Tokens occupying the model's context window after the turn's LAST model
   * call (its prompt plus its output). Not a turn total: a multi-step agent
   * turn's summed input re-counts the same prefix every step, so the backend
   * must report the final step on its own (claude: `contextTokens`, which the
   * claude backend derives from the last main-thread `assistant` message).
   */
  readonly contextTokens?: number;
  /** Size of the model's context window, when the backend reports it (claude `modelUsage[*].contextWindow`). */
  readonly contextWindowTokens?: number;
  /** Reported dollar cost of the turn, when the backend prices it (claude `totalCostUsd`, opencode `cost`). */
  readonly costUsd?: number;
  /** Prompt/input tokens. */
  readonly inputTokens?: number;
  /** Model identifier the usage is attributed to, when the backend names it. */
  readonly model?: string;
  /** Completion/output tokens. */
  readonly outputTokens?: number;
  /** Reasoning/thinking tokens, when the backend accounts them separately (opencode `tokens.reasoning`). */
  readonly reasoningTokens?: number;
  /**
   * Total tokens: the backend's explicit total, else the sum of input + output when either is
   * present (for opencode's `tokens` tree, plus reasoning and cache, matching v1's `tokens.total`).
   */
  readonly totalTokens?: number;
}

const asFiniteNumber = (value: unknown): number | undefined => {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : undefined;
};

const asNonEmptyString = (value: unknown): string | undefined => {
  return typeof value === 'string' && value !== '' ? value : undefined;
};

/** @description First finite number among the candidates, else undefined. */
const firstNumber = (...candidates: readonly unknown[]): number | undefined => {
  for (const candidate of candidates) {
    const parsed = asFiniteNumber(candidate);
    if (parsed !== undefined) {
      return parsed;
    }
  }

  return undefined;
};

/**
 * @description Largest `contextWindow` across claude's per-model usage map. A turn can call
 * several models (a small one for housekeeping); the conversation's own model
 * is the one with the biggest window.
 */
const largestModelContextWindow = (modelUsage: unknown): number | undefined => {
  if (!isRecord(modelUsage)) {
    return undefined;
  }

  const windows = Object.values(modelUsage)
    .map((entry) => {
      return isRecord(entry) ? asFiniteNumber(entry.contextWindow) : undefined;
    })
    .filter((value): value is number => value !== undefined && value > 0);

  return windows.length > 0 ? Math.max(...windows) : undefined;
};

const safeParseRecord = (json: string): Record<string, unknown> | null => {
  if (json === '') {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(json);

    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const toMetaRecord = (input: unknown): Record<string, unknown> | null => {
  if (typeof input === 'string') {
    return safeParseRecord(input);
  }

  if (isRecord(input)) {
    return input;
  }

  return null;
};

/**
 * @description Normalize a backend's usage metadata into a typed {@link NormalizedTokenUsage}.
 * Accepts either the parsed metadata record or its JSON string; anything else
 * (null, array, unparseable, primitive) yields an empty `{}`.
 *
 * @public
 */
export const normalizeUsage = (input: unknown): NormalizedTokenUsage => {
  const meta = toMetaRecord(input);

  if (meta === null) {
    return {};
  }

  const usage = isRecord(meta.usage) ? meta.usage : {};
  const tokens = isRecord(meta.tokens) ? meta.tokens : {};
  const cache = isRecord(tokens.cache) ? tokens.cache : {};

  const inputTokens = firstNumber(
    usage.input_tokens,
    usage.inputTokens,
    usage.prompt_tokens,
    usage.promptTokens,
    tokens.input,
    meta.input_tokens,
    meta.inputTokens,
  );
  const outputTokens = firstNumber(
    usage.output_tokens,
    usage.outputTokens,
    usage.completion_tokens,
    usage.completionTokens,
    tokens.output,
    meta.output_tokens,
    meta.outputTokens,
  );
  const cacheReadTokens = firstNumber(
    usage.cache_read_input_tokens,
    usage.cacheReadInputTokens,
    usage.cacheReadTokens,
    usage.cached,
    cache.read,
  );
  const cacheWriteTokens = firstNumber(
    usage.cache_creation_input_tokens,
    usage.cacheCreationInputTokens,
    usage.cacheWriteTokens,
    cache.write,
  );
  const reasoningTokens = firstNumber(
    usage.reasoning_tokens,
    usage.reasoningTokens,
    tokens.reasoning,
  );
  const explicitTotal = firstNumber(
    usage.total_tokens,
    usage.totalTokens,
    tokens.total,
    meta.total_tokens,
    meta.totalTokens,
  );
  const costUsd = firstNumber(
    meta.totalCostUsd,
    meta.total_cost_usd,
    meta.cost,
    usage.costUsd,
    usage.costUSD,
    usage.cost,
  );
  const model =
    asNonEmptyString(meta.model) ??
    asNonEmptyString(usage.model) ??
    (isRecord(meta.modelUsage) ? Object.keys(meta.modelUsage)[0] : undefined);

  const contextTokens = firstNumber(meta.contextTokens, usage.contextTokens);
  const contextWindowTokens = firstNumber(
    meta.contextWindow,
    usage.contextWindow,
    largestModelContextWindow(meta.modelUsage),
  );

  // opencode v1 sent `tokens.total` = input + output + reasoning + cache; v2
  // dropped it, so rebuild the same sum from its `tokens` tree rather than
  // fall back to input + output and under-count every v2 turn.
  const isOpencodeTree = Object.keys(tokens).length > 0;
  const opencodeExtras = [reasoningTokens, cacheReadTokens, cacheWriteTokens];
  const totalParts = [
    inputTokens,
    outputTokens,
    ...(isOpencodeTree ? opencodeExtras : []),
  ];
  const summable = totalParts.filter(
    (value): value is number => value !== undefined,
  );
  const totalTokens =
    explicitTotal ??
    (summable.length > 0 ? summable.reduce((a, b) => a + b, 0) : undefined);

  return {
    ...(cacheReadTokens !== undefined ? { cacheReadTokens } : {}),
    ...(cacheWriteTokens !== undefined ? { cacheWriteTokens } : {}),
    ...(contextTokens !== undefined ? { contextTokens } : {}),
    ...(contextWindowTokens !== undefined ? { contextWindowTokens } : {}),
    ...(costUsd !== undefined ? { costUsd } : {}),
    ...(inputTokens !== undefined ? { inputTokens } : {}),
    ...(model !== undefined ? { model } : {}),
    ...(outputTokens !== undefined ? { outputTokens } : {}),
    ...(reasoningTokens !== undefined ? { reasoningTokens } : {}),
    ...(totalTokens !== undefined ? { totalTokens } : {}),
  };
};

/** @description True when the usage carries no reported numbers (all token/cost fields absent). */
const hasNoCounts = (usage: NormalizedTokenUsage): boolean => {
  return (
    usage.inputTokens === undefined &&
    usage.outputTokens === undefined &&
    usage.cacheReadTokens === undefined &&
    usage.cacheWriteTokens === undefined &&
    usage.reasoningTokens === undefined &&
    usage.totalTokens === undefined &&
    usage.costUsd === undefined
  );
};

/**
 * @description True when a {@link NormalizedTokenUsage} has at least one reported numeric
 * count. Renderers use this to decide whether to show anything at all; the
 * persistence path uses it to skip writing an empty usage row.
 *
 * @public
 */
export const hasUsageCounts = (
  usage: NormalizedTokenUsage | undefined,
): boolean => {
  return usage !== undefined && !hasNoCounts(usage);
};

const addOptional = (
  a: number | undefined,
  b: number | undefined,
): number | undefined => {
  if (a === undefined && b === undefined) {
    return undefined;
  }

  return (a ?? 0) + (b ?? 0);
};

/**
 * @description Accumulate two usages into a running total. Token counts and cost add; the
 * model is the most recent non-empty one (b wins). Absent-on-both fields stay
 * absent so the result degrades as gracefully as its inputs. Used to fold
 * opencode's multiple mid-stream `step_finish` chunks into one turn total.
 *
 * @public
 */
export const sumUsage = (
  a: NormalizedTokenUsage,
  b: NormalizedTokenUsage,
): NormalizedTokenUsage => {
  const cacheReadTokens = addOptional(a.cacheReadTokens, b.cacheReadTokens);
  const cacheWriteTokens = addOptional(a.cacheWriteTokens, b.cacheWriteTokens);
  const costUsd = addOptional(a.costUsd, b.costUsd);
  const inputTokens = addOptional(a.inputTokens, b.inputTokens);
  const outputTokens = addOptional(a.outputTokens, b.outputTokens);
  const reasoningTokens = addOptional(a.reasoningTokens, b.reasoningTokens);
  const totalTokens = addOptional(a.totalTokens, b.totalTokens);
  const model = b.model ?? a.model;
  // Context occupancy is a snapshot, not a count: the latest report wins.
  const contextTokens = b.contextTokens ?? a.contextTokens;
  const contextWindowTokens = b.contextWindowTokens ?? a.contextWindowTokens;

  return {
    ...(cacheReadTokens !== undefined ? { cacheReadTokens } : {}),
    ...(cacheWriteTokens !== undefined ? { cacheWriteTokens } : {}),
    ...(contextTokens !== undefined ? { contextTokens } : {}),
    ...(contextWindowTokens !== undefined ? { contextWindowTokens } : {}),
    ...(costUsd !== undefined ? { costUsd } : {}),
    ...(inputTokens !== undefined ? { inputTokens } : {}),
    ...(model !== undefined ? { model } : {}),
    ...(outputTokens !== undefined ? { outputTokens } : {}),
    ...(reasoningTokens !== undefined ? { reasoningTokens } : {}),
    ...(totalTokens !== undefined ? { totalTokens } : {}),
  };
};

const trimTrailingZero = (value: number): string => {
  const fixed = value.toFixed(1);

  return fixed.endsWith('.0') ? fixed.slice(0, -2) : fixed;
};

/**
 * @description Compact human token count: `1234` → `1.2k`, `12000` → `12k`, `1_500_000` →
 * `1.5M`, `< 1000` rounded to an integer. Non-finite input renders `0`.
 *
 * @public
 */
export const formatTokenCount = (value: number): string => {
  if (!Number.isFinite(value)) {
    return '0';
  }

  const magnitude = Math.abs(value);

  if (magnitude < 1000) {
    return String(Math.round(value));
  }

  if (magnitude < 1_000_000) {
    return `${trimTrailingZero(value / 1000)}k`;
  }

  return `${trimTrailingZero(value / 1_000_000)}M`;
};

/**
 * @description Format a dollar cost for display: `< $1` keeps 3 decimals (`$0.042`), larger
 * amounts 2 (`$1.20`). Returns `undefined` for absent/non-finite input so
 * callers can omit the cost entirely.
 *
 * @public
 */
export const formatUsageCost = (
  costUsd: number | undefined,
): string | undefined => {
  if (costUsd === undefined || !Number.isFinite(costUsd)) {
    return undefined;
  }

  return `$${costUsd.toFixed(Math.abs(costUsd) < 1 ? 3 : 2)}`;
};
