/**
 * The read API for the JV rosters: one list per school.
 *
 * A school's JV squad is one of data/<sport>/team-rosters.json's (lib/players/rosters.ts): the file
 * `pnpm build-players` writes from the player registry, which reads two JV sources:
 *
 *   - data/<sport>/jv-rosters.json is each registry school's MaxPreps JV roster page (`<team URL>jv/roster/`,
 *     the JV sport season), rebuilt by `pnpm fetch-rosters --level jv` with the varsity roster's own
 *     parser and the same file contract (lib/players/rosters-schema.ts RostersSchema).
 *   - data/<sport>/jv-rosters-school-sites.json is the JV lists the schools' own athletics sites (or the page
 *     a school links as its roster) publish for 2026-27, transcribed by hand with the date each was read
 *     and the evidence for its season (the posture of lib/jv/jv-school-sites.ts' JV results). Its contract is
 *     lib/jv/jv-site-rosters-schema.ts'; neither file is bundled, and nothing here reads one
 *     (lib/players/roster-captures.ts does, for the scripts and the tests).
 *
 * A player on the school's varsity squad is not repeated on its JV list, and the list counts them (`onVarsity`):
 * several MaxPreps JV pages carry the whole program (Marin Academy's lists all 18 varsity players with
 * their varsity numbers), and a player on both lists may be a swing player or a copy, which nothing
 * published tells apart. The two lists' rows are matched as people (data/players.json), so a player the
 * two spell differently is still one.
 *
 * Which list a team page shows, when both sources have one: the one that lists more JV players once
 * the varsity players are taken out, and the school's own on a tie, unless a person chose one
 * (data/<sport>/rosters-enrichment.json `listOfRecord`). Neither source is reliably the
 * fuller one (Palo Alto's MaxPreps list has 23 to its site's 22; Los Gatos' MaxPreps JV page lists one
 * player, because its MaxPreps varsity page carries the whole program, to its site's 32). A row's blanks are
 * filled from the other list, whose count is kept (`other`) and the page names it. A school with neither has
 * no JV roster here: the team page shows no JV roster section, rather than an empty state on dozens of pages
 * that would say only that nobody published one.
 *
 * York, which plays Santa Catalina's PCAL JV slot (lib/jv/jv-teams.ts JV_OUTSIDE_TEAMS), has no list on
 * either: MaxPreps' York JV roster page lists nobody and york.org's field hockey page has a schedule
 * only (both read 2026-11-06).
 */

import { getJvSquad, type MergedPlayer, type RosterList, type TeamSquad } from '../players/rosters';
import type { TeamSlug } from '../types';

export { JvSiteRosterPlayerSchema, JvSiteRosterSchema, JvSiteRostersFileSchema, type JvSiteRoster, type JvSiteRostersFile } from './jv-site-rosters-schema';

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
  /** 'curated' when a person chose the list shown (rosters-enrichment.json `listOfRecord`), not the fuller-list rule. */
  chosenBy: 'rule' | 'curated';
  /** The other source's list, when it names a JV player: how many it lists, less the varsity ones. */
  other: { source: JvRosterSource; sourceLabel: string | null; url: string | null; count: number } | null;
}

/** "Zoë  O'Brien" → "zoe obrien": a name compared across two sources' spellings. */
export function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hostOf(url: string): string {
  return new URL(url).hostname.replace(/^(www|m)\./, '');
}

const sourceOf = (l: RosterList): JvRosterSource => (l.source === 'maxpreps' ? 'maxpreps' : 'school-site');
const labelOf = (l: RosterList): string | null => (l.source === 'maxpreps' ? 'MaxPreps' : l.url === null ? null : hostOf(l.url));

/**
 * A school's JV roster (see the module comment for which source), less the players on its varsity
 * roster; null when no source lists its JV players. A list whose every player is on the varsity roster
 * is still returned (with no players), so the page can say so rather than drop the section silently.
 */
export function getJvRoster(slug: TeamSlug): JvRoster | null {
  return squadRoster(slug, getJvSquad(slug), 'JV');
}

/**
 * A squad below varsity as a team page lists it (getJvRoster's rules, and lib/freshman/freshman-rosters.ts' at the
 * freshman level); null when no source lists its players.
 */
export function squadRoster(slug: TeamSlug, squad: TeamSquad | undefined, level: 'JV' | 'freshman'): JvRoster | null {
  if (!squad || squad.record === null) return null;
  const [shown, ...rest] = squad.lists;
  // A list of record is a list somebody read: it has a date.
  if (shown.readAt === null) throw new Error(`lib/jv/jv-rosters.ts: ${slug}: the ${level} list of record was never read`);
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
