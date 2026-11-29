import * as React from 'react';

import { cn } from '../../utils/cn';

export interface DialogBodyProps extends React.ComponentProps<'div'> {}

/**
 * @description The scrolling region of a dialog: `DialogHeader` and
 * `DialogFooter` stay pinned while this shrinks to fit the height-capped
 * content. An element wrapping all three (a `form`, say) needs
 * `flex min-h-0 flex-col`.
 * @public
 */
export const DialogBody = (props: DialogBodyProps): React.ReactElement => {
  const { className, ...rest } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <div
      className={cn(
        'relative -m-1 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1',
        className,
      )}
      {...rest}
    />
  );
};
