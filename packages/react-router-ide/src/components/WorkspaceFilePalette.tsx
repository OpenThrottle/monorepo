import {
  cn,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import type { IdeWorkspaceListing } from '../data/view-models';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

/** @description Default cap on rendered matches to keep the DOM bounded on large repos. */
export const DEFAULT_FILE_PALETTE_LIMIT = 200;

export interface WorkspaceFilePaletteProps {
  className?: string;
  /** Workspace listing from the loader's cheap tier (full path set). */
  listing: IdeWorkspaceListing;
  /** Max matches rendered at once. Defaults to {@link DEFAULT_FILE_PALETTE_LIMIT}. */
  maxResults?: number;
  /** Fired with the workspace-relative path when a file is chosen. */
  onSelectFile?: (path: string) => void;
}

/**
 * @description A cmdk command palette for browsing a workspace's files. Renders nothing until
 * the user types, then client-filters the listing and renders only the matches
 * (capped), so the DOM stays bounded regardless of repository size. Built-in cmdk
 * filtering is disabled (`shouldFilter={false}`) so the cap is authoritative.
 *
 * @public
 */
export const WorkspaceFilePalette = (
  props: WorkspaceFilePaletteProps,
): React.ReactElement => {
  const {
    className,
    listing,
    maxResults = DEFAULT_FILE_PALETTE_LIMIT,
    onSelectFile,
  } = props;

  // Hooks
  const [query, setQuery] = React.useState('');

  // Setup
  const trimmed = query.trim().toLowerCase();
  // Debounce the filter term so a large path set is scanned at most once per
  // quiet window rather than on every keystroke.
  const debouncedTrimmed = useDebouncedValue({ value: trimmed });
  // Lowercase every path once per `listing.paths` identity instead of on each
  // keystroke; pair each lowercased entry with its original for rendering.
  const lowercasedPaths = React.useMemo(
    () =>
      listing.paths.map(
        (path) => ({ lower: path.toLowerCase(), path }) as const,
      ),
    [listing.paths],
  );
  const matches = React.useMemo(() => {
    if (debouncedTrimmed === '') return [];

    return lowercasedPaths
      .filter((entry) => entry.lower.includes(debouncedTrimmed))
      .map((entry) => entry.path);
  }, [debouncedTrimmed, lowercasedPaths]);
  const visible = matches.slice(0, maxResults);
  const hiddenCount = matches.length - visible.length;

  // Handlers

  // Markup
  const typePrompt = (
    <div className="text-muted-foreground p-4 text-sm">
      Type to filter {listing.paths.length} files in{' '}
      {listing.repository.displayName}.
    </div>
  );
  const noMatches = <CommandEmpty>No files match “{query}”.</CommandEmpty>;
  const fileGroup = (
    <CommandGroup>
      {visible.map((path) => (
        <CommandItem
          key={path}
          onSelect={() => onSelectFile?.(path)}
          value={path}
        >
          {path}
        </CommandItem>
      ))}
    </CommandGroup>
  );
  const hiddenNote = (
    <div className="text-muted-foreground p-2 text-center text-xs">
      Showing {visible.length} of {matches.length} — narrow your filter to see
      more.
    </div>
  );
  const renderContent = (): React.ReactElement => {
    if (debouncedTrimmed === '') {
      return typePrompt;
    }

    if (visible.length === 0) {
      return noMatches;
    }

    return fileGroup;
  };

  // Life Cycle

  // 🔌 Short Circuit
  return (
    <Command
      className={cn('rounded-lg border', className)}
      data-testid="WorkspaceFilePalette"
      shouldFilter={false}
    >
      <CommandInput
        onValueChange={setQuery}
        placeholder={`Filter ${listing.paths.length} files…`}
        value={query}
      />
      <CommandList>
        {renderContent()}
        {hiddenCount > 0 ? hiddenNote : null}
      </CommandList>
    </Command>
  );
};
