import type { RolloutFlagCatalog, RolloutHydrationState } from '../types';
import type { RolloutResolvedValues } from '../utils';
import { useRequiredRolloutContext } from './useRequiredRolloutContext';

/**
 * @description Full resolved flag map plus hydration status / application key (debugging).
 *
 * Prefer {@link useRolloutFlag} / {@link useIsRolloutEnabled} in nested UI.
 *
 * @example
 * ```ts
 * const { applicationKey, hydration, values } = useRollout(flags);
 * ```
 *
 * @public
 */
export type UseRolloutResult<TCatalog extends RolloutFlagCatalog> = {
  readonly applicationKey: string;
  readonly hydration: RolloutHydrationState;
  readonly values: RolloutResolvedValues<TCatalog>;
};

/**
 * @public
 */
export const useRollout = <TCatalog extends RolloutFlagCatalog>(
  flags: TCatalog,
): UseRolloutResult<TCatalog> => {
  // Hooks
  const { applicationKey, hydration, values } = useRequiredRolloutContext(
    'useRollout',
    flags,
  );

  // Setup

  // Handlers

  // Markup

  // Life Cycle

  // 🔌 Short Circuit

  return { applicationKey, hydration, values };
};
