import { cn } from '@openthrottle/react-router-shadcn';
import {
  GlobalFeatureOnboardingTrigger,
  GlobalHeading,
} from '@openthrottle/react-router-ui-global';
import { FlaskConicalIcon } from 'lucide-react';
import * as React from 'react';

import { EVAL_RUNS_COPY } from '~/routing/evals/data/copy';

export interface EvalsIntroductionProps {
  readonly className?: string;
  /** The standing line under the heading, describing the tab being shown. */
  readonly description: string;
}

/**
 * @description The evals area's header, shared by the Runs and Trajectories
 * tabs: the heading with its "How it works" trigger, and the standing line
 * describing what the tab shows.
 */
export const EvalsIntroduction = (
  props: EvalsIntroductionProps,
): React.ReactElement => {
  const { className, description } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div className={cn(className)} data-testid="EvalsIntroduction">
      <GlobalHeading
        className="mb-4"
        heading="h1"
        icon={FlaskConicalIcon}
        title={EVAL_RUNS_COPY.pageTitle}
      >
        <GlobalFeatureOnboardingTrigger />
      </GlobalHeading>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
  );
};
