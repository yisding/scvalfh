/**
 * The team page's roster section (DATA-SOURCES §1.1j), derived from the team's varsity squad in
 * src/store/players/rosters.ts. Pure, so tests can assert it over built squads
 * (tests/site/features/teams/roster-view.test.ts) and over the real files (tests/refresh/team-pages.test.ts).
 *
 * What the page promises, and this module enforces:
 *   - varsity only: rows a school source marks JV are left out and counted (Los Gatos' MaxPreps page is the whole
 *     program);
 *   - one list says who is on the squad (its list of record): MaxPreps' roster page, or the school's own list where
 *     MaxPreps lists nobody or a person chose the school's (`record`);
 *   - a blank is a blank: a fact nobody published is not printed, never guessed;
 *   - a value that did not come from that list carries `elsewhere`, which the page marks with † and explains under the
 *     list, with a link to every page those values came from (roster-sources.ts);
 *   - where a source disagrees with the value shown, the disagreement is published (roster-conflicts.ts, DESIGN §9);
 *   - a player's own recruiting pages (NCSA and the like, and a MaxPreps page the player or a parent has claimed) are
 *     linked from that player's row;
 *   - a player a public page ties to a club gets a club line linking that club's page (DESIGN §17.4), current clubs
 *     first, and one a public page says has committed to play a college sport gets a commitment line linking the
 *     player's row on /commits (DESIGN §21.5), which cites the sources. The words are src/site/shared/players/
 *     club-lines.ts' and commit-line.ts', so the team page and those pages say the same thing.
 */

import { HAS_CLUB_TEAM_GROUPS } from '../../../catalog/sports/features';
import { dateWithYear, shortDate, toLocalTimestamp } from '../../../core/dates';
import { summarizeClubTeams } from '../../../domain/clubs/club-team-summary';
import type { SummaryGroup } from '../../../domain/clubs/club-team-summary';
import type { TeamSlug } from '../../../model/ids';
import { getCommitsFile } from '../../../store/players/commits';
import { getEnrichedTeamRoster } from '../../../store/players/rosters';
import type { MergedTeamRoster } from '../../../store/players/rosters';
import { sortedPlayers } from '../../../domain/players/roster-row';
import type { MergedPlayer } from '../../../domain/players/roster-row';
import type { OtherRosters } from '../../../domain/players/roster-overlay-schema';
import { playerAnchors, rowPositionWords } from '../../shared/players/player-anchors';
import { PROFILE_ORDER, PROFILE_WORDS, profileLinks } from '../../shared/players/profile-links';
import type { RosterProfileLink } from '../../shared/players/profile-links';
import { gradeWord } from '../../words/grade-word';
import { playerClubGroups } from '../../shared/players/club-lines';
import type { RosterClubGroup } from '../../shared/players/club-lines';
import { playerCommitLine } from '../../shared/players/commit-line';
import type { RosterCommitLine } from '../../shared/players/commit-line';
import { conflictLine } from './roster-conflicts';
import type { RosterConflictLine } from './roster-conflicts';
import { elsewhereSource } from './roster-pages';
import { elsewhereSources, sourceLinks } from './roster-sources';
import type { RosterSourceLink } from './roster-sources';

export interface RosterFact {
  text: string;
  /** true when the value came from a page other than the squad's list of record (the page marks it †). */
  elsewhere: boolean;
}

export interface RosterRow {
  key: string;
  /** The row's `id`, `player-jane-doe` (src/site/shared/players/player-anchors.ts). */
  anchor: string | null;
  name: string;
  /**
   * The name was read from a page other than the list of record, marked †: a source that named MaxPreps'
   * "Player #11", or the other list where it spells the player's official name and the list of record does not.
   */
  nameElsewhere: boolean;
  jersey: RosterFact | null;
  captain: boolean;
  /** Grade, position(s), height — only the ones somebody published, in that order. */
  facts: RosterFact[];
  /**
   * The player's own recruiting pages, NCSA first, field hockey first; one a site and sport: of several, her primary
   * page alone (profileLinks).
   */
  profiles: RosterProfileLink[];
  /**
   * The clubs a public page ties the player to, grouped current, listed, earlier; [] for most rows.
   * Internal links to /clubs/<slug>: they never join `sources`, which back up values the list shows.
   */
  clubs: RosterClubGroup[];
  /**
   * The college a public page says the player has committed to, or null (most rows). An internal
   * link to the player's row on /commits: it never joins `sources`, which back up values the list
   * shows.
   */
  commitment: RosterCommitLine | null;
}

export interface RosterView {
  teamName: string;
  /** What MaxPreps' own roster page read came to, whichever list the squad is read from. */
  status: MergedTeamRoster['status'];
  /** The list the rows are read from; null when no list names anybody (no rows). */
  record: MergedTeamRoster['record'];
  /** How many players MaxPreps' roster page lists for the squad: 0 when it lists nobody. */
  maxprepsCount: number;
  rows: RosterRow[];
  /** false when nobody published a number for any listed player: the column is dropped. */
  showNumbers: boolean;
  /** The longest number on the list, in characters ("21/88" is 5), to size that column. */
  numberChars: number;
  /** Rows a school source says are JV, left off this varsity list. */
  jvLeftOut: number;
  /** Any value on the list came from a page other than its list of record. */
  hasElsewhere: boolean;
  /** Some grade is worked out from a class year on another season (Los Altos, Saratoga). */
  hasDerivedGrade: boolean;
  /**
   * The platforms the listed rows link to, as the footnote names them ("NCSA", "SportsRecruits"),
   * matched by name; claimed MaxPreps profiles are not matched, so they have their own flag.
   */
  profilePlatforms: string[];
  /** Some listed row links its own MaxPreps career page, which the player or a parent has claimed. */
  hasClaimedMaxPreps: boolean;
  /** Some listed row has a club line: the footnote explains them. */
  hasClubs: boolean;
  /** Some club line is a "Listed club" (status unknown): the footnote says what that means. */
  hasListedClub: boolean;
  /**
   * The listed players by club team, above the footnote (volleyball's build, `clubTeamGroups`; DESIGN §17.8): absent
   * when the build does not group, or no listed row has a link to a team.
   */
  clubTeams?: SummaryGroup[];
  /** Some listed row has a commitment line: the footnote explains them. */
  hasCommitments: boolean;
  /**
   * "Oct 3, 2026": when the commitments were researched. The footnote dates them, since the roster's
   * other "as of" is MaxPreps' twice-daily read and a commitment line is not refreshed with it.
   */
  commitsCheckedOn: string;
  /**
   * `/recruiting#<slug>`: this school's block on the page that gathers every school's profiles, clubs
   * and commitments; null when no listed row has any of them (the school is not listed there).
   */
  recruitingHref: string | null;
  coaches: Array<{ key: string; name: string; role: string | null }>;
  conflicts: RosterConflictLine[];
  /** MaxPreps' roster page first, then one link per other site a shown value came from. */
  sources: RosterSourceLink[];
  rosterUrl: string | null;
  /** "Fri Oct 2": when MaxPreps was read (older than the file when carried forward). */
  asOf: string | null;
  /** For a squad read from the school's list: "Nov 26, 2026", the day that list was read. */
  schoolListAsOf: string | null;
  /** The kinds of source the †-marked values came from, as the footnote names them. */
  elsewhereSources: string[];
  /**
   * What other public sources showed for the current roster, as the enrichment file records it per team
   * (src/domain/players/roster-overlay-schema.ts `OtherRosters`). The empty state says only what this says: "none" is
   * the one case that may claim no other source has a roster.
   */
  otherRosters: OtherRosters;
}

function rowFor(team: TeamSlug, p: MergedPlayer, anchor: string | null): RosterRow {
  const facts: RosterFact[] = [];
  if (p.grade !== null) {
    facts.push({ text: gradeWord(p.grade), elsewhere: elsewhereSource(p.provenance.grade) !== null });
  }
  const position = rowPositionWords(p);
  if (position !== null) {
    facts.push({ text: position, elsewhere: elsewhereSource(p.provenance.positions) !== null });
  }
  if (p.height !== null) {
    facts.push({ text: p.height, elsewhere: elsewhereSource(p.provenance.height) !== null });
  }
  return {
    key: p.key,
    anchor,
    // Her nickname in it, as every roster shows it (src/domain/names/name-parts.ts shownName).
    name: p.shownName,
    nameElsewhere: elsewhereSource(p.provenance.name) !== null,
    jersey:
      p.jersey === null
        ? null
        : { text: p.jersey, elsewhere: elsewhereSource(p.provenance.jersey) !== null },
    captain: p.isCaptain,
    facts,
    profiles: profileLinks(p.profiles),
    clubs: p.playerId === null ? [] : playerClubGroups(team, p.playerId),
    commitment: p.playerId === null ? null : playerCommitLine(team, p.playerId),
  };
}

/**
 * `{ clubTeams }` for a build that groups and a roster with a link to a team; nothing otherwise, so no other view gains
 * a key.
 */
function clubTeamsOf(rows: readonly RosterRow[]): { clubTeams?: SummaryGroup[] } {
  const groups = HAS_CLUB_TEAM_GROUPS ? summarizeClubTeams(rows) : null;
  return groups === null ? {} : { clubTeams: groups };
}

/**
 * The roster section for any registry team, in every league. null only for a slug src/store/players/rosters.ts
 * does not hold (not a registry team), so the team page never prints an empty state for something
 * that does not exist. A team no run has covered yet has status 'pending' and says so; one whose
 * fetch failed with nothing to fall back on has status 'error'; one MaxPreps lists no players for
 * has status 'empty', and shows its school's own list when one is on file. Never throws for a registry slug.
 */
export function buildRosterView(slug: TeamSlug): RosterView | null {
  const team = getEnrichedTeamRoster(slug);
  if (!team) return null;

  const players = sortedPlayers(team);
  const anchors = playerAnchors(team.players);
  const rows = players.map((p) => rowFor(slug, p, anchors.get(p.key) ?? null));

  const conflicts: RosterConflictLine[] = players.flatMap((p) => p.conflicts.map((c, i) => conflictLine(p, c, i, team.record)));
  const schoolList = team.record === 'school' ? team.lists.find((l) => l.source === 'school') : undefined;

  return {
    teamName: team.name,
    status: team.status,
    record: team.record,
    maxprepsCount: team.lists.find((l) => l.source === 'maxpreps')?.count ?? 0,
    rows,
    showNumbers: rows.some((r) => r.jersey !== null),
    numberChars: Math.max(0, ...rows.map((r) => r.jersey?.text.length ?? 0)),
    jvLeftOut: team.jvLeftOut,
    hasElsewhere: rows.some((r) => r.nameElsewhere || r.jersey?.elsewhere || r.facts.some((f) => f.elsewhere)),
    hasDerivedGrade: players.some((p) => elsewhereSource(p.provenance.grade)?.derived === true),
    profilePlatforms: PROFILE_ORDER.filter(
      (k) => k !== 'maxpreps' && players.some((p) => p.profiles.some((x) => x.platform === k)),
    ).map((k) => PROFILE_WORDS[k].footnote),
    hasClaimedMaxPreps: players.some((p) => p.profiles.some((x) => x.platform === 'maxpreps')),
    hasClubs: rows.some((r) => r.clubs.length > 0),
    hasListedClub: rows.some((r) => r.clubs.some((g) => g.status === 'unknown')),
    ...clubTeamsOf(rows),
    hasCommitments: rows.some((r) => r.commitment !== null),
    commitsCheckedOn: dateWithYear(getCommitsFile().capturedAt),
    recruitingHref: rows.some((r) => r.commitment !== null || r.clubs.length > 0 || r.profiles.length > 0)
      ? `/recruiting#${slug}`
      : null,
    coaches: team.coaches.map((c, i) => ({ key: `${c.name}-${i}`, name: c.name, role: c.role })),
    conflicts,
    sources: sourceLinks(team, players),
    rosterUrl: team.rosterUrl,
    asOf: team.fetchedAt ? shortDate(toLocalTimestamp(team.fetchedAt)) : null,
    schoolListAsOf: schoolList?.readAt ? dateWithYear(`${schoolList.readAt}T12:00:00`) : null,
    elsewhereSources: elsewhereSources(players),
    otherRosters: team.otherRosters,
  };
}
