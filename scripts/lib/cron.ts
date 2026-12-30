/** When a cron line fires, by GitHub's rules: UTC, and a restricted day of month and day of week fire on either. */

/** One cron field's values within [lo, hi]: lists, ranges and steps (null for `*`, which is every value). */
function cronField(spec: string, lo: number, hi: number): Set<number> | null {
  if (spec === '*') return null;
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const [range, step] = part.split('/');
    const [a, b] = range === '*' ? [lo, hi] : range.includes('-') ? range.split('-').map(Number) : [Number(range), Number(range)];
    for (let v = a; v <= b; v += step ? Number(step) : 1) out.add(v);
  }
  return out;
}

/**
 * The hours a line fires in. A wildcard is every hour, never none: read as none, a schedule of every hour would clash
 * with nothing.
 */
export function hoursOf(cron: string): Set<number> {
  return cronField(cron.split(' ')[1], 0, 23) ?? new Set(Array.from({ length: 24 }, (_, h) => h));
}

/** Whether a line fires on the UTC date of `d`, at any time of it. */
export function firesOnDay(cron: string, d: Date): boolean {
  const [, , dom, month, dow] = cron.split(' ');
  const [days, months, weekdays] = [cronField(dom, 1, 31), cronField(month, 1, 12), cronField(dow, 0, 6)];
  if (months && !months.has(d.getUTCMonth() + 1)) return false;
  if (days && weekdays) return days.has(d.getUTCDate()) || weekdays.has(d.getUTCDay());
  if (days) return days.has(d.getUTCDate());
  if (weekdays) return weekdays.has(d.getUTCDay());
  return true;
}

/** The UTC instants (minute resolution, `2027-01-09T13:20`) a line fires at between two instants. */
export function firings(cron: string, from: number, to: number): string[] {
  const [min, hour] = cron.split(' ');
  const [minutes, hours] = [cronField(min, 0, 59), cronField(hour, 0, 23)];
  const out: string[] = [];
  for (let t = from; t < to; t += 60_000) {
    const d = new Date(t);
    if (minutes && !minutes.has(d.getUTCMinutes())) continue;
    if (hours && !hours.has(d.getUTCHours())) continue;
    if (firesOnDay(cron, d)) out.push(d.toISOString().slice(0, 16));
  }
  return out;
}
