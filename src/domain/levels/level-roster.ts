/**
 * A squad below varsity as a team page lists it: whose list it is, the page a reader opens to see the same list, its
 * players, and what the other source's list has. The JV (src/store/levels/jv-rosters.ts, which says which list is
 * shown) and the freshman level (src/store/levels/freshman-rosters.ts) read theirs through it.
 */

import type { TeamSlug } from '../../model/ids';
import type { MergedPlayer, RosterList, TeamSquad } from '../players/roster-row';

/** One JV player as the team page lists them: the squad's row, whichever list it came from. */
export type JvRosterPlayer = MergedPlayer;

export type JvRosterSource = 'maxpreps' | 'school-site';

export interface JvRoster {
  slug: TeamSlug;
  source: JvRosterSource;
  /** The page a reader opens to see the same list; null for a school's list no public page carries. */
  url: string | null;
  /** "MaxPreps" or the school site's host ("sfhsathletics.com"); null for a school's list no public page carries. */
  sourceLabel: string | null;
  /** When the list was read: an ISO timestamp (MaxPreps) or a date key (a school site). */
  readAt: string;
  /** The JV players, less those on the varsity roster (a freshman list's: less those on the varsity and JV rosters). */
  players: JvRosterPlayer[];
  /**
   * Players the source lists who are on the varsity roster the page shows, left off `players` (for a freshman list,
   * those on the varsity or JV roster).
   */
  onVarsity: number;
  /**
   * 'curated' when a person chose the list shown (rosters-enrichment.json `listOfRecord`), not the fuller-list rule.
   */
  chosenBy: 'rule' | 'curated';
  /** The other source's list, when it names a JV player: how many it lists, less the varsity ones. */
  other: { source: JvRosterSource; sourceLabel: string | null; url: string | null; count: number } | null;
}

function hostOf(url: string): string {
  return new URL(url).hostname.replace(/^(www|m)\./, '');
}

const sourceOf = (l: RosterList): JvRosterSource => (l.source === 'maxpreps' ? 'maxpreps' : 'school-site');

const labelOf = (l: RosterList): string | null => (l.source === 'maxpreps' ? 'MaxPreps' : l.url === null ? null : hostOf(l.url));

/**
 * A school's squad as its page lists it, less the players on the squads above; null when no source lists its players.
 */
export function squadRoster(slug: TeamSlug, squad: TeamSquad | undefined, level: 'JV' | 'freshman'): JvRoster | null {
  if (!squad || squad.record === null) return null;
  const [shown, ...rest] = squad.lists;
  // A list of record is a list somebody read: it has a date.
  if (shown.readAt === null) throw new Error(`src/domain/levels/level-roster.ts: ${slug}: the ${level} list of record was never read`);
  const other = rest.find((l) => l.count > 0) ?? null;
  return {
    slug,
    source: sourceOf(shown),
    url: shown.url,
    sourceLabel: labelOf(shown),
    readAt: shown.readAt,
    players: squad.players,
    onVarsity: squad.elsewhere,
    chosenBy: squad.chosenBy,
    other: other ? { source: sourceOf(other), sourceLabel: labelOf(other), url: other.url, count: other.count } : null,
  };
}
