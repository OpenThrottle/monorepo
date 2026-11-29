// Serializable view-model + transport boundary for @openthrottle/react-router-ide.
//
// The engine (@openthrottle/openthrottle-ide) is a server-only Node library; this
// package is presentational and client-safe. We therefore import ONLY the engine's
// TYPES (`import type` — erased at compile time, never pulls runtime into the bundle).
//
// The engine's leaf result types are already flat, serializable plain data, so they
// cross the React Router loader -> client boundary untouched and are re-exported here
// verbatim as the canonical leaf view-models — no redefinition, no drift. Components
// type their props against these directly (the generated `<Name>Props` interfaces are
// the seam). Engine leaf data passes through unchanged; no mapping helpers are needed.
//
// This package owns only the ENVELOPE DTOs below — the shapes a developer-app loader
// or resource route produces and multiple components share, carrying UI/transport
// metadata the engine's raw arrays don't (echoed query, truncation flag, and the
// repository/project identity the result was produced for).

import type {
  DefinitionLocation,
  ExportedSymbol,
  ReferenceLocation,
  SearchMatch,
  SemanticMatch,
} from '@openthrottle/openthrottle-ide';

/**
 * @description Engine leaf result types, re-exported verbatim as the canonical leaf view-models.
 * @public
 */
export type {
  DefinitionLocation,
  ExportedSymbol,
  ReferenceLocation,
  SearchMatch,
  SemanticMatch,
} from '@openthrottle/openthrottle-ide';

/**
 * @description Identity of the workspace/repository a view-model was produced for. Carried by
 * every envelope so the UI can label the active repo and stay project-aware.
 * @public
 */
export interface IdeRepositoryRef {
  /** Human-readable repository name (e.g. the registered checkout's displayName). */
  displayName: string;
  /** Linked project id when the repository is associated with one. */
  projectId?: string;
  /** Stable id of the selected repository (drives the `?repositoryId=` param). */
  repositoryId: string;
}

/**
 * @description Workspace file listing produced by the loader's cheap (ripgrep) tier. `paths` is
 * the full workspace-relative set; the client filters/caps it (cmdk palette).
 * @public
 */
export interface IdeWorkspaceListing {
  /** Every tracked file, as workspace-relative POSIX paths. */
  paths: string[];
  /** The repository these paths belong to. */
  repository: IdeRepositoryRef;
  /** True when the engine capped the path set (reserved; listFiles is uncapped today). */
  truncated: boolean;
}

/**
 * @description Text-search result envelope (ripgrep tier). Echoes the query back and flags when
 * matches were capped at the engine's `maxResults`.
 * @public
 */
export interface IdeSearchResult {
  /** The matched lines (engine leaf type, passed through). */
  matches: SearchMatch[];
  /** The query that produced these matches, echoed for the client. */
  query: string;
  /** The repository searched. */
  repository: IdeRepositoryRef;
  /** True when matches were capped (maxResults reached). */
  truncated: boolean;
}

/**
 * @description Exported-symbols envelope (lazy ts-morph tier). Returned by the symbols resource
 * route when the Symbols tab is opened.
 * @public
 */
export interface IdeExportsResult {
  /** The repository whose exports were enumerated. */
  repository: IdeRepositoryRef;
  /** Exported symbols (engine leaf type, passed through). */
  symbols: ExportedSymbol[];
  /** True when the symbol set was capped. */
  truncated: boolean;
}

/**
 * @description Definition + references resolved for a single selected symbol (click-driven
 * fetcher). `symbol` echoes the resolved target for labeling.
 * @public
 */
export interface IdeSymbolDetails {
  /** Resolved declaration site(s). */
  definitions: DefinitionLocation[];
  /** Every reference across the workspace. */
  references: ReferenceLocation[];
  /** The repository the symbol belongs to. */
  repository: IdeRepositoryRef;
  /** The resolved symbol, for display (name + origin). */
  symbol: IdeSymbolRef;
}

/**
 * @description A minimal reference to a resolved symbol, for labeling the def/references panel.
 * @public
 */
export interface IdeSymbolRef {
  /** 1-based line of the symbol's declaration. */
  line: number;
  /** The symbol's name. */
  name: string;
  /** Workspace-relative POSIX path of the declaration's file. */
  path: string;
}

/**
 * @description Index status for the semantic tier (as-const object; no TS enum). Mirrors the server's
 * codeIndexStatus and drives which state the Semantic tab renders.
 * - `unavailable`: no embeddings provider configured (gated Empty state)
 * - `hostedOptInRequired`: the server embeds through a hosted API (openai/gemini) and has not
 *   opted code in with `CODE_EMBEDDINGS_ALLOW_HOSTED=true`, so code is never sent to it (gated)
 * - `notIndexed`: provider configured, nothing indexed yet (offer the Index action)
 * - `indexing`: a code-index job is running (in-progress affordance)
 * - `failed`: the last code-index job failed (show the reason and offer the Index action again);
 *   any indexed chunks are a partial index
 * - `ready`: the repository is indexed and searchable
 * @public
 */
export const IDE_SEMANTIC_STATUS = {
  failed: 'failed',
  hostedOptInRequired: 'hostedOptInRequired',
  indexing: 'indexing',
  notIndexed: 'notIndexed',
  ready: 'ready',
  unavailable: 'unavailable',
} as const;

export type IdeSemanticStatusKey = keyof typeof IDE_SEMANTIC_STATUS;
/** @description A semantic index status value. @public */
export type IdeSemanticStatusValue =
  (typeof IDE_SEMANTIC_STATUS)[IdeSemanticStatusKey];

/**
 * @description Semantic-search result envelope. `status` selects the rendered state; `available` is
 * retained for back-compat and is false exactly when `status` is `unavailable` or `hostedOptInRequired`.
 * @public
 */
export interface IdeSemanticResult {
  /** False when the semantic index/provider is unavailable (render the gated state). Equivalent to `status` being `unavailable` or `hostedOptInRequired`. */
  available: boolean;
  /** Why the last index job failed, when `status` is `failed`; null otherwise. */
  readonly failedReason: string | null;
  /** Number of indexed chunks for the repository (0 when not indexed). */
  indexedChunks: number;
  /** Semantic matches (engine leaf type, passed through). */
  matches: SemanticMatch[];
  /** The query that produced these matches, echoed for the client. */
  query: string;
  /** The repository searched. */
  repository: IdeRepositoryRef;
  /** Index status driving the rendered state. */
  status: IdeSemanticStatusValue;
}
