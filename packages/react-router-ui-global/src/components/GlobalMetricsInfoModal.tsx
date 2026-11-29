import {
  DialogBody,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { GLOBAL_METRICS_STAT_CARD_DOCS } from '../config';
import { GlobalModal } from './GlobalModal';

export interface GlobalMetricsInfoModalProps {
  /**
   * @description Optional deep link to a persistent definitions panel (e.g. Settings → Debug).
   */
  readonly definitionsHref?: string;
}

const MODAL_KEY = 'ServerMetricsInfo' as const;
const MODAL_PARAM = 'modal' as const;

export const GlobalMetricsInfoModal = (
  props: GlobalMetricsInfoModalProps,
): React.ReactElement => {
  const { definitionsHref } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <GlobalModal param={MODAL_PARAM} value={MODAL_KEY}>
      <div
        className="flex min-h-0 flex-col gap-4"
        data-testid="GlobalMetricsInfoModal"
      >
        <DialogHeader>
          <DialogTitle className="text-card-foreground text-base font-semibold">
            What you are looking at
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm leading-snug font-normal">
            Each poll calls the{' '}
            <code className="bg-muted text-foreground rounded px-1 py-0.5 text-[11px]">
              serverMetrics
            </code>{' '}
            field on{' '}
            <strong className="text-card-foreground">
              openthrottle-server
            </strong>{' '}
            via GraphQL. Numbers describe the API process on the server, not RAM
            or CPU for this browser tab.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="text-muted-foreground text-sm">
          <p className="text-card-foreground mb-2 text-sm font-semibold">
            Stat cards
          </p>
          <ul className="mb-3 list-disc space-y-2 pl-4 font-normal">
            {GLOBAL_METRICS_STAT_CARD_DOCS.map((doc) => (
              <li key={doc.title}>
                <strong className="text-card-foreground">{doc.title}</strong> —{' '}
                {doc.body}
              </li>
            ))}
          </ul>
          <p className="text-card-foreground mb-2 text-sm font-semibold">
            Poll &amp; chart
          </p>
          <ul className="list-disc space-y-2 pl-4 font-normal">
            <li>
              <strong className="text-card-foreground">Poll interval</strong> —
              How often the browser refetches metrics after the first load.{' '}
              <strong className="text-card-foreground">Off</strong> keeps the
              last fetch only (no timer).
            </li>
            <li>
              <strong className="text-card-foreground">
                Metrics over time
              </strong>{' '}
              — X axis is sample index (order of polls in this tab session).
              Lines: RSS (MB), heap used (MB), CPU user (ms); colors match the
              legend under the chart.
            </li>
          </ul>
          {definitionsHref && (
            <p className="border-border mt-3 border-t pt-3 text-xs leading-snug font-normal">
              <a
                className="text-primary font-medium underline underline-offset-2"
                data-testid="GlobalMetricsInfoModal-definitions-link"
                href={definitionsHref}
              >
                Open full definitions in Settings
              </a>{' '}
              (stable reference for support tickets).
            </p>
          )}
        </DialogBody>
      </div>
    </GlobalModal>
  );
};

GlobalMetricsInfoModal.key = MODAL_KEY;
