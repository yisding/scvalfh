/**
 * A team page's JV roster section: the school's JV list from src/store/levels/jv-rosters.ts (the fuller of the school's
 * own athletics site's and MaxPreps' JV roster page, each row's blanks filled from the other), in the varsity roster's
 * order and words, less the players on the varsity roster the page shows above it, with the JV players' own recruiting
 * pages (data/player-accounts.json, on the rows as src/store/players/rosters.ts serves them) linked as the varsity
 * roster links its players', and the youth clubs a public page ties them to (data/<sport>/clubs.json `jvAffiliations`,
 * in the varsity roster's club-line words). JV players stay apart from varsity otherwise: nothing here feeds the
 * varsity roster or the commitments, which are built from the varsity rosters alone.
 *
 * The freshman roster section (buildTeamFreshmanRosterView) is the same view one level down: the school's freshman list
 * from src/store/levels/freshman-rosters.ts, less the players on the varsity and JV rosters above it, in sections by
 * the school's own freshman team where it fields two (Mitty's "Freshman A" and "Freshman B"). Its rows link the
 * players' own recruiting pages where data/player-accounts.json has them; no club line (clubs.json ties JV players
 * only).
 *
 * SERVER-ONLY: reads src/store/levels/jv-rosters, which imports the data files.
 */

import { dateWithYear, shortDate, toLocalTimestamp } from '../../../core/dates';
import { gradeWord } from '../../words/grade-word';
import { getJvProfilesFile } from '../../../store/levels/jv-profiles';
import { getFreshmanRoster } from '../../../store/levels/freshman-rosters';
import { getJvRoster } from '../../../store/levels/jv-rosters';
import { type JvRoster } from '../../../domain/levels/level-roster';
import { sortedPlayers } from '../../../domain/players/roster-row';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { TeamSlug } from '../../../model/ids';
import { jvPlayerClubGroups, type RosterClubGroup } from '../../shared/players/club-lines';
import {
  profileLinks,
  profilePlatformWords,
  type RosterProfileLink,
} from '../../shared/players/profile-links';
import { rowPositionWords } from '../../shared/players/player-anchors';

export interface LevelRosterRow {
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

export interface LevelRosterView {
  /** The squad: the JV, or the freshman team (buildTeamFreshmanRosterView). */
  level: 'jv' | 'freshman';
  teamName: string;
  /** Every row, in the order the sections list them. */
  rows: LevelRosterRow[];
  /**
   * The rows by the school's own team, where it fields two at the level and names them ("Freshman A"); otherwise one
   * section with no name.
   */
  sections: Array<{ name: string | null; rows: LevelRosterRow[] }>;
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
   * The other source's list, when it names a player: its words for the footnote ("MaxPreps’ JV roster",
   * "the JV list on palyathletics.com"), its page, how many JV players it lists less the varsity ones, and why
   * the list above is the one shown: it is the 'fuller', the two list as many and the school's own is shown
   * (a 'tie'), or a person 'chose' it (src/store/levels/jv-rosters.ts).
   */
  other: { words: string; url: string | null; count: number; shown: 'fuller' | 'tie' | 'chose' } | null;
  /**
   * Players the source lists who are on a roster above: not repeated (src/store/levels/jv-rosters.ts). For the JV, the
   * varsity roster; for the freshman team, the varsity and JV rosters.
   */
  onVarsity: number;
  /** The platforms the rows' profile links go to, for the footnote ("SportsRecruits"); [] when none. */
  profilePlatforms: string[];
  /**
   * When the JV profiles were looked for: "Nov 6, 2026". null for a freshman list, whose players no full round has
   * searched for one by one (Saint Francis' girls soccer freshmen were, on 2026-12-22).
   */
  profilesCheckedOn: string | null;
  /** A later day some JV profiles were added without a full round, or null. */
  profilesAddedOn: string | null;
}

/** The JV roster section for a registry school, or null when no source lists its JV players. */
export function buildTeamJvRosterView(slug: TeamSlug): LevelRosterView | null {
  return squadView(slug, 'jv', getJvRoster(slug));
}

/**
 * The freshman roster section for a registry school, or null when no source lists its freshman players (or the build
 * has no freshman level).
 */
export function buildTeamFreshmanRosterView(slug: TeamSlug): LevelRosterView | null {
  return squadView(slug, 'freshman', getFreshmanRoster(slug));
}

function squadView(slug: TeamSlug, level: LevelRosterView['level'], roster: JvRoster | null): LevelRosterView | null {
  const team = getTeamBySlug(slug);
  if (!team || !roster) return null;
  const jv = level === 'jv';
  const { addedOn } = getJvProfilesFile();
  const levelWord = jv ? 'JV' : 'freshman';
  // Each of the school's teams at the level in the order its list names them first, then by number when most
  // players have one (the varsity roster's rule), else by last name.
  const names = [...new Set(roster.players.map((p) => p.squadName))];
  const sections = names.map((name) => ({
    name,
    rows: sortedPlayers({ players: roster.players.filter((p) => p.squadName === name) }).map((p): LevelRosterRow => ({
      key: p.key,
      name: p.shownName,
      jersey: p.jersey,
      captain: p.isCaptain,
      facts: [p.grade === null ? null : gradeWord(p.grade), rowPositionWords(p), p.height].filter((f): f is string => f !== null),
      profiles: profileLinks(p.profiles),
      clubs: jv && p.playerId !== null ? jvPlayerClubGroups(slug, p.playerId) : [],
    })),
  }));
  const rows = sections.flatMap((s) => s.rows);
  return {
    level,
    teamName: team.name,
    rows,
    sections: sections.length > 0 ? sections : [{ name: null, rows: [] }],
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
              ? `MaxPreps’ ${levelWord} roster`
              : roster.other.sourceLabel === null
                ? `${team.name}’s own ${levelWord} list`
                : `the ${levelWord} list on ${roster.other.sourceLabel}`,
          url: roster.other.url,
          count: roster.other.count,
          shown: roster.chosenBy === 'curated' ? 'chose' : roster.other.count === roster.players.length ? 'tie' : 'fuller',
        }
      : null,
    onVarsity: roster.onVarsity,
    profilePlatforms: profilePlatformWords(roster.players.flatMap((p) => p.profiles.map((x) => x.platform))),
    profilesCheckedOn: jv ? dateWithYear(`${getJvProfilesFile().capturedAt}T12:00:00`) : null,
    profilesAddedOn: jv && addedOn !== null ? dateWithYear(`${addedOn}T12:00:00`) : null,
  };
}
