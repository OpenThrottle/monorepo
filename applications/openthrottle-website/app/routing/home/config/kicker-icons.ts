/**
 * The icon each section kicker leads with, from the shared lucide set.
 * Product rows look theirs up by `shot`.
 */
import {
  CalendarClock,
  ChartColumn,
  CircleHelp,
  ListChecks,
  Package,
  Wallet,
} from 'lucide-react';

/** @description The kicker icon for each landing-page section. */
export const KICKER_ICONS = {
  byo: Wallet,
  faq: CircleHelp,
  plans: ListChecks,
  scheduled: CalendarClock,
  setup: Package,
  usage: ChartColumn,
} as const;

export type KickerIconsKey = keyof typeof KICKER_ICONS;
export type KickerIconsValue = (typeof KICKER_ICONS)[KickerIconsKey];
