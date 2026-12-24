/**
 * The months' names, for a page that prints one without its day: a calendar's captions, the season rail's month chips.
 * A whole date is src/core/dates.ts. No imports: src/site/features/schedule/rail-targets.ts is in the filters' client
 * bundle.
 */
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;
