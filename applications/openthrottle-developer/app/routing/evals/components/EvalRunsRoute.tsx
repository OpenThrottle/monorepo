import {
  Badge,
  cn,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@openthrottle/react-router-shadcn';
import {
  GlobalFeatureOnboarding,
  GlobalFeatureOnboardingModal,
  GlobalScreen,
} from '@openthrottle/react-router-ui-global';
import * as React from 'react';
import { Link } from 'react-router';

import type { EvalRunListRowFragment } from '~/__generated__/graphql';
import { EvalsIntroduction } from '~/routing/evals/components/EvalsIntroduction';
import { EvalsTabs } from '~/routing/evals/components/EvalsTabs';
import { EvalsToolbar } from '~/routing/evals/components/EvalsToolbar';
import { EVALS_TAB } from '~/routing/evals/config/defaults';
import {
  EVAL_RUNS_COPY,
  EVAL_RUNS_ONBOARDING,
} from '~/routing/evals/data/copy';
import type { EvalRepository } from '~/routing/evals/types';
import {
  describeRunConfig,
  formatEvalTimestamp,
} from '~/routing/evals/utils/report-format';

export interface EvalRunsDataset {
  readonly id: string;
  readonly name: string;
  readonly runs: readonly EvalRunListRowFragment[];
  readonly version: number;
}

export interface EvalRunsRouteProps {
  readonly className?: string;
  /** Null until a repository is picked. */
  readonly datasets: readonly EvalRunsDataset[] | null;
  readonly repositories: readonly EvalRepository[];
  readonly selectedRepositoryId: string | null;
}

/**
 * @description The evals Runs index. The introduction, tabs and toolbar are the
 * same with or without a repository picked; the toolbar's select picks one. With
 * no repository registered the body is the onboarding block; with none picked
 * it is a short prompt; with one picked it lists each dataset with its runs and
 * a link to each run's report.
 */
export const EvalRunsRoute = (
  props: EvalRunsRouteProps,
): React.ReactElement => {
  const { className, datasets, repositories, selectedRepositoryId } = props;

  // Hooks

  // Setup
  const copy = EVAL_RUNS_COPY;
  const columns = copy.runColumns;
  const hasDatasets = (datasets ?? []).length > 0;
  const hasRepositories = repositories.length > 0;

  // Handlers

  // Markup
  const onboarding = <GlobalFeatureOnboarding content={EVAL_RUNS_ONBOARDING} />;
  const pickPrompt = (
    <p className="text-muted-foreground text-sm">{copy.pickRepository}</p>
  );
  const noRuns = (
    <p className="text-muted-foreground text-sm">{copy.emptyRuns}</p>
  );
  const renderRunsTable = (
    runs: readonly EvalRunListRowFragment[],
  ): React.ReactElement => {
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{columns.config}</TableHead>
            <TableHead>{columns.k}</TableHead>
            <TableHead>{columns.status}</TableHead>
            <TableHead>{columns.started}</TableHead>
            <TableHead>{columns.report}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.map((run) => {
            return (
              <TableRow key={run.id}>
                <TableCell>{describeRunConfig(run)}</TableCell>
                <TableCell className="tabular-nums">{run.k}</TableCell>
                <TableCell>
                  <Badge color="slate">{run.status}</Badge>
                </TableCell>
                <TableCell>{formatEvalTimestamp(run.createdAt)}</TableCell>
                <TableCell>
                  <Link
                    className="underline-offset-4 hover:underline"
                    to={`/evals/runs/${run.id}`}
                  >
                    {copy.openReport}
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    );
  };
  const datasetSections = (datasets ?? []).map((dataset) => {
    const hasRuns = dataset.runs.length > 0;

    return (
      <section
        aria-label={dataset.name}
        className="flex flex-col gap-2"
        key={dataset.id}
      >
        <h2 className="text-sm font-medium">
          {dataset.name}{' '}
          <span className="text-muted-foreground">
            {copy.datasetVersion}
            {dataset.version}
          </span>
        </h2>
        {hasRuns ? renderRunsTable(dataset.runs) : noRuns}
      </section>
    );
  });
  const noDatasets = (
    <p className="text-muted-foreground text-sm">{copy.emptyDatasets}</p>
  );
  const datasetList = (
    <div className="flex flex-col gap-6">
      {hasDatasets ? datasetSections : noDatasets}
    </div>
  );

  const toolbar = (
    <EvalsToolbar
      allLabel={null}
      repositories={repositories}
      selectedRepositoryId={selectedRepositoryId}
    />
  );
  const selectedBody = selectedRepositoryId === null ? pickPrompt : datasetList;
  const body = hasRepositories ? selectedBody : onboarding;

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <GlobalScreen
      className={cn('flex w-full flex-col gap-6 p-4 md:p-8 lg:p-12', className)}
    >
      <GlobalFeatureOnboardingModal content={EVAL_RUNS_ONBOARDING} />
      <EvalsIntroduction description={copy.pageDescription} />
      <EvalsTabs active={EVALS_TAB.runs} />
      {hasRepositories ? toolbar : null}
      <div data-testid="EvalRunsRoute">{body}</div>
    </GlobalScreen>
  );
};
