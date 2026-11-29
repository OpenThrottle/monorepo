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

import type { EvalRunsRepository } from '~/routing/evals/components/EvalRunsRoute';
import { EVAL_RUNS_COPY } from '~/routing/evals/data/copy';

export interface EvalsToolbarProps {
  readonly className?: string;
  readonly repositories: readonly EvalRunsRepository[];
  readonly selectedRepositoryId: string | null;
}

/**
 * @description The evals Runs toolbar. Its repository select writes
 * `?repositoryId=` and keeps every other search param (an open "How it works"
 * modal included), so the loader re-runs for the picked repository.
 */
export const EvalsToolbar = (props: EvalsToolbarProps): React.ReactElement => {
  const { className, repositories, selectedRepositoryId } = props;

  // Hooks
  const [searchParams, setSearchParams] = useSearchParams();

  // Setup
  const copy = EVAL_RUNS_COPY;
  const hasRepositories = repositories.length > 0;
  const selectedLabel = repositories.find((repository) => {
    return repository.id === selectedRepositoryId;
  })?.displayName;

  // Handlers
  const handleRepositoryChange = (repositoryId: string): void => {
    const next = new URLSearchParams(searchParams);

    next.set('repositoryId', repositoryId);
    setSearchParams(next);
  };

  // Markup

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
        value={selectedRepositoryId ?? ''}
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
    </div>
  );
};
