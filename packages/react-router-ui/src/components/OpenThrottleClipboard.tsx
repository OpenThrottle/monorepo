import { cn } from '@openthrottle/react-router-shadcn';
import * as React from 'react';

export interface OpenThrottleClipboardProps {
  /** Names the button for assistive tech while idle; defaults to `label`. */
  readonly ariaLabel?: string;
  readonly className?: string;
  /** Shown for two seconds after a successful copy. */
  readonly copiedLabel?: string;
  readonly label?: string;
  readonly text: string;
}

/**
 * @description Renders a button that copies the given text to the clipboard.
 */
export const OpenThrottleClipboard = (
  props: OpenThrottleClipboardProps,
): React.ReactElement => {
  const {
    ariaLabel,
    className,
    copiedLabel = 'Copied!',
    label = 'Copy to clipboard',
    text,
  } = props;

  // Hooks
  const [copied, setCopied] = React.useState(false);

  // Setup
  const idleAriaLabel = ariaLabel ?? label;

  // Handlers
  const onClick = (): void => {
    const hasClipboard = typeof navigator?.clipboard !== 'undefined';
    const method = hasClipboard ? onCopyModern : onCopyFallback;

    try {
      void method(text);
      setCopied(true);
    } catch (error) {
      console.error(`🚨 Failed to copy text to clipboard`, error);

      setCopied(false);
    }
  };

  /**
   * @see https://stackoverflow.com/questions/51805395/navigator-clipboard-is-undefined
   * @description Fallback for when navigator.clipboard is undefined which is
   * the case in older browsers, and when running on localhost as this API
   * requires SSL.
   */
  const onCopyFallback = (text: string) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;

    document.body.appendChild(textArea);
    textArea.select();

    document.execCommand('copy');
    textArea.remove();
  };

  const onCopyModern = async (text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  // Markup

  // Life Cycle
  React.useEffect(() => {
    if (!copied) return undefined;
    const t = window.setTimeout(() => {
      setCopied(false);
    }, 2000);

    return () => {
      window.clearTimeout(t);
    };
  }, [copied]);

  // 🔌 Short Circuit

  return (
    <button
      aria-label={copied ? 'Copied' : idleAriaLabel}
      className={cn('cursor-pointer', className)}
      onClick={onClick}
      type="button"
    >
      {copied ? copiedLabel : label}
    </button>
  );
};
