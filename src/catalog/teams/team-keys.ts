/**
 * The keys that two spellings of one team, or two sources' rows of one game, meet on. Pure text: nothing here reads the
 * registry.
 */

/** Case-, punctuation- and "High School"-insensitive key. */
export function normalizeTeamKey(input: string): string {
  const flat = input.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return flat.endsWith('highschool') ? flat.slice(0, -'highschool'.length) : flat;
}

/**
 * One side of a game as the cross-source join key: its registry slug, else `name:` and
 * the name lower-cased with everything but a-z and 0-9 removed. Every source joined to MaxPreps
 * (si.com in src/ingest/crosscheck/sblive-crosscheck.ts and src/ingest/sources/sblive.ts, the official schedules in
 * src/ingest/official/match.ts, the school calendars in src/ingest/sources/vnn-ics.ts) keys a side with this, so
 * the two halves of a join agree exactly.
 */
export function sideJoinKey(side: { slug: string | null; name: string }): string {
  return side.slug ?? `name:${side.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}`;
}

/** Two side keys as one order-independent pair key, `a~b` sorted: the pair half of the cross-source join key. */
export function unorderedPairKey(a: string, b: string): string {
  return [a, b].sort().join('~');
}
