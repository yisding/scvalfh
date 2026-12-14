/**
 * A team page's JV roster section: the school's JV list from lib/jv/jv-rosters.ts (the fuller of the
 * school's own athletics site's and MaxPreps' JV roster page, each row's blanks filled from the other), in the
 * varsity roster's order and words, less the players on the varsity roster the page shows above it, with the JV
 * players' own recruiting pages (data/player-accounts.json, on the rows as lib/players/rosters.ts serves them)
 * linked as the varsity roster links its players', and the youth clubs a public page ties them to
 * (data/<sport>/clubs.json `jvAffiliations`, in the varsity roster's club-line words). JV players stay apart from varsity otherwise:
 * nothing here feeds the varsity roster or the commitments, which are built from the varsity rosters alone.
 *
 * SERVER-ONLY: reads lib/jv/jv-rosters, which imports the data files.
 */

import { dateWithYear, gradeWord, shortDate, toLocalTimestamp } from '../../lib/format';
import { getJvProfilesFile } from '../../lib/jv/jv-profiles';
import { getJvRoster } from '../../lib/jv/jv-rosters';
import { sortedPlayers } from '../../lib/players/rosters';
import { getTeamBySlug } from '../../lib/teams';
import type { TeamSlug } from '../../lib/types';
import { jvPlayerClubGroups, type RosterClubGroup } from '../clubs/club-view';
import { profileLinks, profilePlatformWords, type RosterProfileLink } from '../teams/roster-view';
import { rowPositionWords } from '../teams/player-anchors';

export interface JvRosterRow {
  key: string;
  name: string;
  jersey: string | null;
  captain: boolean;
  /** Grade, position, height: only the ones the source gives, in that order. */
  facts: string[];
  /** The player's own recruiting pages, in the varsity roster's order and words; [] for most. */
  profiles: RosterProfileLink[];
  /** The clubs a public page ties the player to, grouped as the varsity roster's club line; [] for most. */
  clubs: RosterClubGroup[];
}

export interface TeamJvRosterView {
  teamName: string;
  rows: JvRosterRow[];
  /** false when the source gives no number for any player: the column is dropped. */
  showNumbers: boolean;
  /** The longest number on the list, in characters, to size that column. */
  numberChars: number;
  source: 'maxpreps' | 'school-site';
  /** "MaxPreps" or the school site's host; null for a school's own list no public page carries. */
  sourceLabel: string | null;
  /** null for a school's own list no public page carries: the footnote names it and nothing links. */
  sourceUrl: string | null;
  /** "Fri Nov 6" (MaxPreps' read) or "Nov 6, 2026" (the day a school's page was read). */
  asOf: string;
  /**
   * The other source's list, when it names a JV player: its words for the footnote ("MaxPreps’ JV roster",
   * "the JV list on palyathletics.com"), its page, how many JV players it lists less the varsity ones, and why
   * the list above is the one shown: it is the 'fuller', the two list as many and the school's own is shown
   * (a 'tie'), or a person 'chose' it (lib/jv/jv-rosters.ts).
   */
  other: { words: string; url: string | null; count: number; shown: 'fuller' | 'tie' | 'chose' } | null;
  /** Players the source lists who are on the varsity roster above: not repeated (lib/jv/jv-rosters.ts). */
  onVarsity: number;
  /** The platforms the rows' profile links go to, for the footnote ("SportsRecruits"); [] when none. */
  profilePlatforms: string[];
  /** When the JV profiles were looked for: "Nov 6, 2026". */
  profilesCheckedOn: string;
}

/** The JV roster section for a registry school, or null when no source lists its JV players. */
export function buildTeamJvRosterView(slug: TeamSlug): TeamJvRosterView | null {
  const team = getTeamBySlug(slug);
  const roster = getJvRoster(slug);
  if (!team || !roster) return null;
  // By number when most players have one (the varsity roster's rule), else by last name.
  const rows = sortedPlayers(roster).map((p): JvRosterRow => ({
    key: p.key,
    name: p.shownName,
    jersey: p.jersey,
    captain: p.isCaptain,
    facts: [p.grade === null ? null : gradeWord(p.grade), rowPositionWords(p), p.height].filter((f): f is string => f !== null),
    profiles: profileLinks(p.profiles),
    clubs: p.playerId === null ? [] : jvPlayerClubGroups(slug, p.playerId),
  }));
  return {
    teamName: team.name,
    rows,
    showNumbers: rows.some((r) => r.jersey !== null),
    numberChars: Math.max(0, ...rows.map((r) => r.jersey?.length ?? 0)),
    source: roster.source,
    sourceLabel: roster.sourceLabel,
    sourceUrl: roster.url,
    asOf: roster.source === 'maxpreps' ? shortDate(toLocalTimestamp(roster.readAt)) : dateWithYear(`${roster.readAt}T12:00:00`),
    other: roster.other
      ? {
          words:
            roster.other.source === 'maxpreps'
              ? 'MaxPreps’ JV roster'
              : roster.other.sourceLabel === null
                ? `${team.name}’s own JV list`
                : `the JV list on ${roster.other.sourceLabel}`,
          url: roster.other.url,
          count: roster.other.count,
          shown: roster.chosenBy === 'curated' ? 'chose' : roster.other.count === roster.players.length ? 'tie' : 'fuller',
        }
      : null,
    onVarsity: roster.onVarsity,
    profilePlatforms: profilePlatformWords(roster.players.flatMap((p) => p.profiles.map((x) => x.platform))),
    profilesCheckedOn: dateWithYear(`${getJvProfilesFile().capturedAt}T12:00:00`),
  };
}
