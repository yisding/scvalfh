/**
 * A list of followed teams kept in this browser (DESIGN §35, §41.8): the rules every such list shares. Each live event
 * and the club season has a list of its own, under its own key, `<html>` attribute and restamp global and with entries
 * of its own form, so following a team in one never marks a team of another.
 *
 * Not a 'use client' module, and nothing here imports one: server modules read these constants into a head script or a
 * stylesheet, and a constant imported from a client module would arrive as a client reference (the reason
 * src/site/prefs/pinned-team-script.ts gives). The browser half is use-follow-list.ts.
 *
 * A value is checked where it is read. The head scripts hold the same rule in ES5, each written out in its own string;
 * tests/site/features/tournaments/event-follow.test.ts and tests/site/features/club-season/club-follow.test.ts run
 * both on the same inputs.
 */

/** How many teams one list holds at most: a family's teams and their friends', with room to spare. */
export const FOLLOW_MAX = 40;

export interface FollowList {
  /** The storage key. Not versioned, like the site's other keys (local-store.ts). */
  key: string;
  /** The `<html>` attribute the head script and the hook stamp, and the stylesheet keys off. */
  attr: string;
  /** The global the head script leaves behind, so a same-tab write can restamp `<html>` with the script's own code. */
  restamp: string;
  /** The form of one entry. */
  entry: RegExp;
}

/** A stored value → the followed entries, in stored order: well-formed, unique, at most FOLLOW_MAX. */
export function parseFollowList(value: string | null | undefined, entry: RegExp): string[] {
  const out: string[] = [];
  if (!value) return out;
  for (const item of value.split(' ')) {
    if (out.length >= FOLLOW_MAX) break;
    if (entry.test(item) && !out.includes(item)) out.push(item);
  }
  return out;
}
