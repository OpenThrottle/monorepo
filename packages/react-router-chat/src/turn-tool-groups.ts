import type { ChatToolCategory } from './data/chat-tool-categories';
import {
  CHAT_TOOL_CATEGORY_BY_NAME,
  CHAT_TOOL_CATEGORY_ORDER,
} from './data/chat-tool-categories';
import { CHAT_TOOL_SUMMARY_COPY } from './data/copy';
import type { ChatTurnEvent, ChatTurnToolEvent } from './types';
import type { ChatToolStatusValue } from './types';
import { CHAT_TOOL_STATUS } from './types';

/** @description A run of two or more consecutive tool events, folded for display. */
export interface TurnTimelineToolGroup {
  readonly kind: 'tools';
  readonly tools: readonly ChatTurnToolEvent[];
}

/** @description Any single non-tool event (text/thinking/usage/session), rendered as-is. */
export interface TurnTimelineEventItem {
  readonly event: ChatTurnEvent;
  readonly kind: 'event';
}

/** @description One render slot in the turn timeline. @public */
export type TurnTimelineItem = TurnTimelineEventItem | TurnTimelineToolGroup;

/**
 * @description Fold an already-`sortOrder`-ordered event list into render slots: runs of
 * consecutive `tool` events become a single {@link TurnTimelineToolGroup}
 * (even a run of one — the renderer decides whether to group or show a lone
 * card); any non-tool event breaks the run and passes through as an `event`
 * slot. Pure and render-time only — no state-shape change.
 *
 * @public
 */
export const buildTurnTimeline = (
  events: readonly ChatTurnEvent[],
): readonly TurnTimelineItem[] => {
  const items: TurnTimelineItem[] = [];
  let run: ChatTurnToolEvent[] = [];

  const flush = (): void => {
    if (run.length > 0) {
      items.push({ kind: 'tools', tools: run });
      run = [];
    }
  };

  for (const event of events) {
    if (event.kind === 'tool') {
      run.push(event);
      continue;
    }
    flush();
    items.push({ event, kind: 'event' });
  }
  flush();

  return items;
};

/**
 * @description Aggregate status for a folded tool group, in precedence order: any still
 * `running` → running (the group is live), else any `failed` → failed, else
 * any `notRun` → not run, else `succeeded`. Empty groups report `succeeded`.
 * Drives the group's summary pill.
 *
 * @public
 */
export const aggregateToolStatus = (
  tools: readonly ChatTurnToolEvent[],
): ChatToolStatusValue => {
  if (tools.some((tool) => tool.status === CHAT_TOOL_STATUS.running)) {
    return CHAT_TOOL_STATUS.running;
  }
  if (tools.some((tool) => tool.status === CHAT_TOOL_STATUS.failed)) {
    return CHAT_TOOL_STATUS.failed;
  }
  if (tools.some((tool) => tool.status === CHAT_TOOL_STATUS.notRun)) {
    return CHAT_TOOL_STATUS.notRun;
  }
  return CHAT_TOOL_STATUS.succeeded;
};

/**
 * @description The "active" step a collapsed group surfaces: the most recent still-running
 * tool, else the last tool in the run. Returns null only for an empty group.
 *
 * @public
 */
export const activeToolOf = (
  tools: readonly ChatTurnToolEvent[],
): ChatTurnToolEvent | null => {
  const lastRunning = tools
    .filter((tool) => tool.status === CHAT_TOOL_STATUS.running)
    .at(-1);

  return lastRunning ?? tools.at(-1) ?? null;
};

/**
 * @description A tool name in the form {@link CHAT_TOOL_CATEGORY_BY_NAME} is keyed by:
 * trimmed, lower-case, `-` as `_`.
 * @public
 */
export const normalizeToolName = (name: string): string => {
  return name.trim().toLowerCase().replaceAll('-', '_');
};

/**
 * @description The summary category a tool name counts under (see
 * {@link CHAT_TOOL_CATEGORY_BY_NAME}); names are matched case-insensitively,
 * with `-` treated as `_`. Unknown names are `other`.
 * @public
 */
export const toolCategoryOf = (name: string): ChatToolCategory => {
  const key = normalizeToolName(name);

  return Object.hasOwn(CHAT_TOOL_CATEGORY_BY_NAME, key)
    ? (CHAT_TOOL_CATEGORY_BY_NAME[key] ?? 'other')
    : 'other';
};

const capitalize = (text: string): string => {
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const joinClauses = (clauses: readonly string[]): string => {
  const { conjunction, separator } = CHAT_TOOL_SUMMARY_COPY;
  const last = clauses.at(-1) ?? '';
  const head = clauses.slice(0, -1);

  if (head.length === 0) {
    return last;
  }

  return `${head.join(separator)} ${conjunction} ${last}`;
};

/**
 * @description A sentence describing what a folded tool group did, e.g. "Ran 3 commands
 * and edited 2 files". Counts tools per category and reads them in
 * {@link CHAT_TOOL_CATEGORY_ORDER}; when no tool is categorized the sentence
 * is just "Used N tools". Wording lives in {@link CHAT_TOOL_SUMMARY_COPY}.
 *
 * @public
 */
export const summarizeToolGroup = (
  tools: readonly ChatTurnToolEvent[],
): string => {
  const counts = new Map<ChatToolCategory, number>();
  for (const tool of tools) {
    const category = toolCategoryOf(tool.name);
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const onlyOther = counts.size === 1 && counts.has('other');

  const clauses = CHAT_TOOL_CATEGORY_ORDER.flatMap((category) => {
    const count = counts.get(category) ?? 0;
    if (count === 0) {
      return [];
    }
    const templates = onlyOther
      ? CHAT_TOOL_SUMMARY_COPY.otherOnly
      : CHAT_TOOL_SUMMARY_COPY.clauses[category];
    const template = count === 1 ? templates.one : templates.many;

    return [template.replace(CHAT_TOOL_SUMMARY_COPY.countToken, String(count))];
  });

  if (clauses.length === 0) {
    return CHAT_TOOL_SUMMARY_COPY.empty;
  }

  return capitalize(joinClauses(clauses));
};

/**
 * @description A run of two or more adjacent tool groups, thinking blocks and answered
 * permission requests — everything an agent did between two pieces of visible
 * prose — folded into one row.
 *
 * @public
 */
export interface TurnTimelineActivityGroup {
  /** The constituent slots, in emission order. */
  readonly items: readonly TurnTimelineItem[];
  readonly kind: 'activity';
  /** Aggregate status across every nested tool (see {@link aggregateToolStatus}). */
  readonly status: ChatToolStatusValue;
  /** How many thinking segments the run contains. */
  readonly thinkingCount: number;
  /** How many tool calls the run contains, across all nested groups. */
  readonly toolCount: number;
}

/** @description One top-level render slot after the second-level activity fold. @public */
export type TurnTimelineSlot = TurnTimelineActivityGroup | TurnTimelineItem;

/**
 * @description Minimum number of adjacent slots before a run is worth wrapping. A lone tool
 * group or a lone thinking block renders better on its own than nested one
 * level deeper.
 *
 * @public
 */
export const ACTIVITY_GROUP_MIN_SLOTS = 2;

// An answered permission request is part of what the agent did, so it folds
// with the tools and thinking around it; left outside, it splits the run and
// strands the last thought as a lone "Thinking" right above the reply. A
// pending one stays outside — it is waiting on the user.
const isActivitySlot = (item: TurnTimelineItem): boolean => {
  if (item.kind === 'tools') {
    return true;
  }

  const { event } = item;
  if (event.kind === 'permission') {
    return event.resolution !== null;
  }

  return event.kind === 'thinking';
};

const isThinkingSlot = (item: TurnTimelineItem): boolean => {
  return item.kind === 'event' && item.event.kind === 'thinking';
};

// A thinking event with no reasoning renders nothing (see ChatThinkingBlock),
// so it must not pad a run toward the fold threshold either.
const isRenderableSlot = (item: TurnTimelineItem): boolean => {
  return (
    item.kind === 'tools' ||
    item.event.kind !== 'thinking' ||
    item.event.text.trim() !== ''
  );
};

const toolsOf = (items: readonly TurnTimelineItem[]): ChatTurnToolEvent[] => {
  return items.flatMap((item) =>
    item.kind === 'tools' ? [...item.tools] : [],
  );
};

/**
 * @description Second-level fold over {@link buildTurnTimeline}'s output: any run of adjacent
 * tool groups and thinking blocks — i.e. everything between two text/usage/
 * session events — collapses into one {@link TurnTimelineActivityGroup}, so a
 * long agentic turn reads as a single "activity" row rather than an endless
 * stack. Text, usage, session and still-pending permission slots break the run and pass through
 * unchanged, as do runs shorter than {@link ACTIVITY_GROUP_MIN_SLOTS}. Pure and
 * render-time only.
 *
 * @public
 */
export const foldTurnActivity = (
  items: readonly TurnTimelineItem[],
): readonly TurnTimelineSlot[] => {
  const slots: TurnTimelineSlot[] = [];
  let run: TurnTimelineItem[] = [];

  const flush = (): void => {
    if (run.length >= ACTIVITY_GROUP_MIN_SLOTS) {
      const tools = toolsOf(run);
      slots.push({
        items: run,
        kind: 'activity',
        status: aggregateToolStatus(tools),
        thinkingCount: run.filter(isThinkingSlot).length,
        toolCount: tools.length,
      });
    } else {
      slots.push(...run);
    }
    run = [];
  };

  for (const item of items) {
    if (!isRenderableSlot(item)) {
      continue;
    }
    if (isActivitySlot(item)) {
      run.push(item);
      continue;
    }
    flush();
    slots.push(item);
  }
  flush();

  return slots;
};
