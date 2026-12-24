/**
 * Two lists of names compared, and a long one cut short for a message.
 */

/** The items of `a` not in `b`. */
export function diff(a: Iterable<string>, b: Iterable<string>): string[] {
  const bs = new Set(b);
  return [...a].filter((x) => !bs.has(x));
}

/** The first five, and the count when there are more. */
export function sample(list: readonly string[]): string {
  return list.slice(0, 5).join(', ') + (list.length > 5 ? `, … (${list.length})` : '');
}
