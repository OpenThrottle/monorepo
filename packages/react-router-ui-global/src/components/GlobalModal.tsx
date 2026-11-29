import { Dialog, DialogContent } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { useUrlSyncedOverlay } from '../hooks/useUrlSyncedOverlay';

export interface GlobalModalProps extends React.PropsWithChildren {
  readonly param: string;
  readonly value: string;
}

/**
 * @description URL-synced dialog capped to the viewport. Wrap tall content in
 * `DialogBody` to keep the header and close button pinned; a wrapper around the
 * header and body needs `flex min-h-0 flex-col`.
 */
export const GlobalModal = (props: GlobalModalProps): React.ReactElement => {
  const { children, param: paramProp = 'modal', value } = props;

  // Hooks
  const { onOpenChange, open } = useUrlSyncedOverlay({
    // clearParamsOnClose: ['keep'],
    openValue: value,
    param: paramProp,
  });

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="data-[state=closed]:slide-out-to-top-[0%] max-w-5xl">
        {children}
      </DialogContent>
    </Dialog>
  );
};

GlobalModal.key = 'daily-stats';
