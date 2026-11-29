import { editorHref } from '@openthrottle/react-router-ide';

import { WorkspaceEditorId } from '~/__generated__/graphql';

export interface WorkspaceEditorLaunchInput {
  /** Plan the prompt should run; omitted from folder-only links. */
  readonly planId: string;
  /** Absolute host path to open. Empty string means "unresolved". */
  readonly workingDirectory: string;
}

export interface WorkspaceEditorDeepLink {
  /**
   * Open-one-file link for an absolute path. `null` when the path is empty or
   * the editor has no file URL scheme (Claude Code links carry only a folder).
   */
  readonly buildFileHref: (absolutePath: string) => string | null;
  /**
   * Open-folder link, no prompt. `null` when no working directory resolved —
   * callers skip the button rather than render a dead link.
   */
  readonly buildFolderHref: (workingDirectory: string) => string | null;
  /**
   * Open-with-prompt link for a specific plan. `null` when the editor cannot
   * carry a prompt, or when a folder-based editor has no working directory.
   */
  readonly buildPlanHref: (input: WorkspaceEditorLaunchInput) => string | null;
  /** Button copy identifying the editor ("Open in {label}"). */
  readonly label: string;
  /**
   * True when the editor's prompt link cannot also target a folder, so the
   * prompt lands in whatever window is already focused. The UI must say so.
   */
  readonly promptTargetsFocusedWindow: boolean;
}

/**
 * @description `URLSearchParams` form-encodes spaces as `+`. That is legal in a query
 * string, but a handler that reads the value with `decodeURIComponent` gets a
 * literal `+` back. Percent-encoding is unambiguous under both readings, so
 * normalize after building — never hand-roll the encoding itself.
 */
const toQueryString = (params: URLSearchParams): string => {
  return params.toString().replaceAll('+', '%20');
};

const buildClaudeHref = (params: URLSearchParams): string => {
  return `claude://code/new?${toQueryString(params)}`;
};

/**
 * @description Plain-language, not `/ot-loop <planId>`: the Claude desktop app defuses a
 * leading `/` in any link-supplied prompt (it seeds `／`, U+FF0F) so a link can
 * never arm a slash command. Naming the skill lets the model invoke it instead,
 * which requires `ot-loop` to keep `disable-model-invocation: false`.
 */
const buildClaudePlanPrompt = (planId: string): string => {
  return `Run OpenThrottle plan ${planId} with the ot-loop skill`;
};

const buildClaudeFolderHref = (workingDirectory: string): string | null => {
  if (workingDirectory === '') {
    return null;
  }
  return buildClaudeHref(new URLSearchParams({ folder: workingDirectory }));
};

const buildClaudePlanHref = (
  input: WorkspaceEditorLaunchInput,
): string | null => {
  const { planId, workingDirectory } = input;
  if (workingDirectory === '') {
    return null;
  }
  return buildClaudeHref(
    new URLSearchParams({
      folder: `${workingDirectory}/`,
      q: buildClaudePlanPrompt(planId),
    }),
  );
};

const buildClaudeFileHref = (): null => {
  return null;
};

const buildCursorFileHref = (absolutePath: string): string | null => {
  if (absolutePath === '') {
    return null;
  }
  return editorHref({ absolutePath, scheme: 'cursor' });
};

const buildVscodeFileHref = (absolutePath: string): string | null => {
  if (absolutePath === '') {
    return null;
  }
  return editorHref({ absolutePath, scheme: 'vscode' });
};

const buildCursorFolderHref = (workingDirectory: string): string | null => {
  if (workingDirectory === '') {
    return null;
  }
  return editorHref({ absolutePath: workingDirectory, scheme: 'cursor' });
};

const buildVscodeFolderHref = (workingDirectory: string): string | null => {
  if (workingDirectory === '') {
    return null;
  }
  return editorHref({ absolutePath: workingDirectory, scheme: 'vscode' });
};

/**
 * @description Deep-link metadata per supported editor. Exhaustive over `WorkspaceEditorId`
 * on purpose: adding an editor to the schema fails typecheck here until its
 * link shape is declared, rather than silently rendering a dead link.
 *
 * The three editors do not share a URL shape, so this models capability rather
 * than a single scheme string:
 *
 * - **Claude Code** — `claude://code/new?folder=…&q=…`. Both a folder and a
 *   prompt; Claude always shows a confirmation dialog for a link-supplied
 *   folder, so the link cannot silently open an unexpected checkout. The
 *   prompt is seeded, never auto-sent, and cannot be a slash command.
 * - **Cursor** — `cursor://anysphere.cursor-deeplink/prompt?text=…` carries a
 *   prompt but *no* folder, so it lands in the focused Cursor window. We ship
 *   the button anyway (it is still the fastest path when Cursor is already
 *   open on the right checkout) with `promptTargetsFocusedWindow` set so the
 *   UI can state that in a tooltip. Its folder link stays `cursor://file…`.
 * - **VS Code** — `vscode://file…`, open-folder only. There is no stable
 *   prompt parameter (microsoft/vscode#279701 is still open); do not invent
 *   one.
 *
 * Per-file links (`buildFileHref`) exist for the two editors with a
 * `<scheme>://file/<abs>` handler; Claude Code has none, so it returns null.
 */
export const WORKSPACE_EDITOR_DEEP_LINKS: Record<
  WorkspaceEditorId,
  WorkspaceEditorDeepLink
> = {
  [WorkspaceEditorId.Claude]: {
    buildFileHref: buildClaudeFileHref,
    buildFolderHref: buildClaudeFolderHref,
    buildPlanHref: buildClaudePlanHref,
    label: 'Claude Code',
    promptTargetsFocusedWindow: false,
  },
  [WorkspaceEditorId.Cursor]: {
    buildFileHref: buildCursorFileHref,
    buildFolderHref: buildCursorFolderHref,
    buildPlanHref: ({ planId }) =>
      `cursor://anysphere.cursor-deeplink/prompt?${toQueryString(
        new URLSearchParams({
          text: `Run OpenThrottle plan ${planId} following .agents/skills/ot-loop/SKILL.md`,
        }),
      )}`,
    label: 'Cursor',
    promptTargetsFocusedWindow: true,
  },
  [WorkspaceEditorId.Vscode]: {
    buildFileHref: buildVscodeFileHref,
    buildFolderHref: buildVscodeFolderHref,
    buildPlanHref: ({ workingDirectory }) =>
      buildVscodeFolderHref(workingDirectory),
    label: 'VS Code',
    promptTargetsFocusedWindow: false,
  },
};

/**
 * @description Resolve deep-link metadata for an editor id, tolerating ids the server knows
 * but this client's generated enum does not yet.
 */
export const getWorkspaceEditorDeepLink = (
  editor: WorkspaceEditorId,
): WorkspaceEditorDeepLink | null => {
  return WORKSPACE_EDITOR_DEEP_LINKS[editor] ?? null;
};
