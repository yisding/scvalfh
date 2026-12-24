/**
 * The one rule that ties a team name to a club (DESIGN §56), for the tournament pages (src/store/tournaments/live-event-files.ts) and
 * the national club rating (src/ingest/club-rating/identity.ts) alike.
 *
 * A name is tried in this order: an exact `teams` entry (the name trimmed); else the club whose prefix is the longest
 * one the name starts with at a word boundary, after `clubMatchText` (lower case, TourneyMachine's '*' and a leading
 * age token removed); else no club. Prefixes are unique, and two different prefixes of one name cannot be the same
 * length, so the longest is never a tie.
 *
 * Pure, with no imports: src/domain/tournaments/event-names.ts is shared with lib/sources, and this file may be too.
 */

/** 'U 16 Saints Hockey Rocks' → 'saints hockey rocks'; 'U14 Gateway Red Stars' → 'gateway red stars'; 'Blue Star U14*' → 'blue star u14'. */
export function clubMatchText(team: string): string {
  return team
    .replace(/\*/g, '')
    .trim()
    .toLowerCase()
    .replace(/^(u\s?-?\s?\d+|\d+u)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Whether `prefix` starts `text` and ends at a word boundary: 'htc' matches 'htc ca u19' but not 'htcx'. Any letter,
 * mark or digit continues the word ('Aimé' is not 'Aim'); a space, hyphen or other sign ends it.
 */
export function matchesPrefix(text: string, prefix: string): boolean {
  return text.startsWith(prefix) && (text.length === prefix.length || !/^[\p{L}\p{M}\p{N}]/u.test(text.slice(prefix.length)));
}

export interface ClubTie {
  /** The club the name is tied to, or null. */
  club: string | null;
  /** How: a `teams` entry, a prefix, or nothing. */
  via: 'team' | 'prefix' | 'none';
}

export type ClubMatcher = (team: string) => ClubTie;

/** A matcher over these prefixes (each a club's) and exact team entries (a club, or null for none). */
export function makeClubMatcher(prefixes: ReadonlyArray<{ prefix: string; slug: string }>, teams: ReadonlyMap<string, string | null> = new Map()): ClubMatcher {
  const longestFirst = [...prefixes].sort((a, b) => b.prefix.length - a.prefix.length);
  return (team) => {
    const name = team.trim();
    if (teams.has(name)) return { club: teams.get(name)!, via: 'team' };
    const text = clubMatchText(name);
    const club = longestFirst.find((p) => matchesPrefix(text, p.prefix))?.slug ?? null;
    return { club, via: club === null ? 'none' : 'prefix' };
  };
}
