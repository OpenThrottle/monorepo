import {
  cn,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { useSearchParams } from 'react-router';

import { EVALS_ALL_REPOSITORIES_VALUE } from '~/routing/evals/config/defaults';
import { EVAL_RUNS_COPY } from '~/routing/evals/data/copy';
import type { EvalRepository } from '~/routing/evals/types';

export interface EvalsToolbarProps {
  /** Text of a leading "every repository" choice; null for no such choice. */
  readonly allLabel: string | null;
  /** Controls placed at the toolbar's trailing edge (e.g. a filter). */
  readonly children?: React.ReactNode;
  readonly className?: string;
  readonly repositories: readonly EvalRepository[];
  readonly selectedRepositoryId: string | null;
}

/**
 * @description The evals toolbar. Its repository select writes
 * `?repositoryId=` and keeps every other search param (an open "How it works"
 * modal included), so the loader re-runs for the picked repository. Given an
 * `allLabel`, the select leads with an "every repository" choice that removes
 * `?repositoryId=` instead.
 */
export const EvalsToolbar = (props: EvalsToolbarProps): React.ReactElement => {
  const { allLabel, children, className, repositories, selectedRepositoryId } =
    props;

  // Hooks
  const [searchParams, setSearchParams] = useSearchParams();

  // Setup
  const copy = EVAL_RUNS_COPY;
  const hasRepositories = repositories.length > 0;
  const isAllSelected = allLabel !== null && selectedRepositoryId === null;
  const unselectedValue = isAllSelected ? EVALS_ALL_REPOSITORIES_VALUE : '';
  const repositoryLabel = repositories.find((repository) => {
    return repository.id === selectedRepositoryId;
  })?.displayName;
  const selectedLabel = isAllSelected ? allLabel : repositoryLabel;

  // Handlers
  const handleRepositoryChange = (repositoryId: string): void => {
    const next = new URLSearchParams(searchParams);

    if (repositoryId === EVALS_ALL_REPOSITORIES_VALUE) {
      next.delete('repositoryId');
    } else {
      next.set('repositoryId', repositoryId);
    }

    setSearchParams(next);
  };

  // Markup
  const allChoice = (
    <SelectItem value={EVALS_ALL_REPOSITORIES_VALUE}>{allLabel}</SelectItem>
  );

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      className={cn('flex w-full flex-wrap items-center gap-2', className)}
      data-testid="EvalsToolbar"
    >
      <Select
        disabled={!hasRepositories}
        onValueChange={handleRepositoryChange}
        value={selectedRepositoryId ?? unselectedValue}
      >
        <SelectTrigger
          aria-label={copy.repositoryLabel}
          className="h-9 w-64 shrink-0 px-3"
          data-testid="EvalsToolbarRepository"
        >
          <SelectValue placeholder={copy.repositoryPlaceholder}>
            {selectedLabel}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {allLabel === null ? null : allChoice}
          {repositories.map((repository) => {
            return (
              <SelectItem key={repository.id} value={repository.id}>
                {repository.displayName}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>

      <div className="min-w-0 flex-1" />
      {children}
    </div>
  );
};
