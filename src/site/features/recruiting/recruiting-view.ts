/**
 * The recruiting page (/recruiting), derived from the team rosters' own rows: each player's recruiting profiles
 * (data/player-accounts.json), the youth clubs a public page ties them to (data/<sport>/clubs.json) and the college
 * commitments a public page reports (data/commitments.json), region → league → school. Pure, so
 * tests/site/features/recruiting/recruiting-view.test.ts can assert it over the real files.
 *
 * - The same rows and words as the team pages: every row is one of src/site/features/teams/roster-view.ts buildRosterView
 *   (alphabetical here), with nothing the data files keep but never render (a quote, a basis, a confidence). For a school
 *   MaxPreps lists nobody for, the rows are those of the school's own list (otherRosters `listed`), with their position as
 *   the one fact. After them come the JV players with a profile or a club (levels/level-roster-view.ts), facts led by
 *   "JV", never with a commitment: commitments are researched for the varsity rosters.
 * - A player is listed only when one of the three exists for them, and a school or league only when it has a listed
 *   player. A school with none is not named or counted anywhere: recall is partial, so an absence says nothing about it.
 *   For the same reason no league's membership note is printed: each names or counts all of its league's schools, and the
 *   page has no section heading for one to qualify (DESIGN §22.5).
 * - No value here is marked †: the team page, which each school's heading links, says where each came from.
 */

import { clubsResearched, getClubsFile } from '../../../store/clubs/clubs';
import { isResearched } from '../../../core/schema-primitives';
import { getCommitsFile } from '../../../store/players/commits';
import { getJvProfilesFile } from '../../../store/levels/jv-profiles';
import { accountCount } from '../../../store/players/player-index';
import { getTeamsGrouped } from '../../../store/season/leagues';
import { dateWithYear } from '../../../core/dates';
import { listWords, plural } from '../../../core/words';
import { REGIONS } from '../../../catalog/leagues/config/sections';
import { leagueHeading } from '../../../catalog/leagues/league-names';
import { getEnrichedTeamRoster, getRosterEnrichment, getRosters } from '../../../store/players/rosters';
import { getJvRoster } from '../../../store/levels/jv-rosters';
import type { RegionId, TeamSlug } from '../../../model/ids';
import { buildTeamJvRosterView, type LevelRosterRow } from '../levels/level-roster-view';
import { buildRosterView, type RosterRow } from '../teams/roster-view';

/** A roster row with something to show here: its commitment, clubs and profiles, as the team page has them. */
export interface RecruitingRow extends Pick<RosterRow, 'key' | 'name' | 'commitment' | 'clubs' | 'profiles'> {
  /** true for a JV player (listed for a profile or a club); "JV" leads its facts. */
  jv: boolean;
  /** Grade, position(s), height: the team page's facts as plain text. */
  facts: string[];
}

export interface RecruitingSchool {
  slug: TeamSlug;
  /** The school's anchor: `#<team slug>`. */
  id: string;
  name: string;
  /** `/teams/<slug>#roster`: the school's own roster, with every source. */
  href: string;
  /** "3 players · 1 committed · 2 with a club · 3 with a profile": only the counts that are not zero. */
  meta: string;
  rows: RecruitingRow[];
}

export interface RecruitingLeague {
  /** The league id, the section's anchor (`#scval`), as on /teams. */
  id: string;
  /** "SCVAL — Santa Clara Valley Athletic League"; a group of independents by its name. */
  title: string;
  /** "12 players at 5 schools" */
  meta: string;
  /** The schools with a listed player, by name; never empty (a league with none is left out). */
  schools: RecruitingSchool[];
}

export interface RecruitingRegion {
  id: RegionId;
  /** "Northern California" */
  name: string;
  /** The region's one-sentence count, at the top of its block. */
  summary: string;
  /** The leagues with a listed player, in /teams' order. */
  leagues: RecruitingLeague[];
}

export interface RecruitingCounts {
  /** Distinct listed players. */
  players: number;
  /** Schools with at least one listed player. */
  schools: number;
  committed: number;
  /** Tied to any club: current, listed or earlier. */
  withClub: number;
  withProfile: number;
  /** Of `players`, the JV players listed (each for a profile or a club); 0 when none. */
  jvWithProfile?: number;
  /** Of those, the JV players with a club line; 0 when none. */
  jvWithClub?: number;
}

export interface RecruitingView {
  lede: string;
  regions: RecruitingRegion[];
  /** The tracked rosters: rosters.json's teams. */
  trackedTeams: number;
  counts: RecruitingCounts;
  /** When each kind of data was researched: "Oct 6, 2026". */
  profilesCheckedOn: string;
  clubsCheckedOn: string;
  commitsCheckedOn: string;
  /**
   * Whether each file holds research (src/core/schema-primitives.ts isResearched): false for a placeholder no round has
   * filled yet, whose date above is the placeholder's and is never printed.
   */
  researched: { profiles: boolean; clubs: boolean; commits: boolean };
}

function recruitingRow(row: RosterRow): RecruitingRow {
  return {
    key: row.key,
    name: row.name,
    jv: false,
    facts: row.facts.map((f) => f.text),
    commitment: row.commitment,
    clubs: row.clubs,
    profiles: row.profiles,
  };
}

/** A JV roster row with a profile or a club: "JV" leads its facts, and it has no commitment line. */
function jvRecruitingRow(row: LevelRosterRow): RecruitingRow {
  return {
    key: `jv-${row.key}`,
    name: row.name,
    jv: true,
    facts: ['JV', ...row.facts],
    commitment: null,
    clubs: row.clubs,
    profiles: row.profiles,
  };
}

const hasAny = (row: Pick<RosterRow, 'commitment' | 'clubs' | 'profiles'>) =>
  row.commitment !== null || row.clubs.length > 0 || row.profiles.length > 0;

function countRows(rows: readonly RecruitingRow[]): Omit<RecruitingCounts, 'schools' | 'players'> & { players: number } {
  return {
    players: rows.length,
    committed: rows.filter((r) => r.commitment !== null).length,
    withClub: rows.filter((r) => r.clubs.length > 0).length,
    withProfile: rows.filter((r) => r.profiles.length > 0).length,
    jvWithProfile: rows.filter((r) => r.jv).length,
    jvWithClub: rows.filter((r) => r.jv && r.clubs.length > 0).length,
  };
}

/** "3 players · 1 committed · 2 with a club · 3 with a profile": the zero counts left out. */
export function schoolMeta(rows: readonly RecruitingRow[]): string {
  const c = countRows(rows);
  return [
    plural(c.players, 'player'),
    c.committed > 0 ? `${c.committed} committed` : null,
    c.withClub > 0 ? `${c.withClub} with a club` : null,
    c.withProfile > 0 ? `${c.withProfile} with a profile` : null,
  ]
    .filter((p): p is string => p !== null)
    .join(' · ');
}

/**
 * A count sentence's breakdown: "16 have committed to a college, 80 are tied to a club and 112
 * have a recruiting profile", the zero counts left out.
 */
function breakdownWords(c: Pick<RecruitingCounts, 'committed' | 'withClub' | 'withProfile'>): string {
  const verb = (n: number, one: string, many: string) => (n === 1 ? one : many);
  return listWords(
    [
      c.committed > 0 ? `${c.committed} ${verb(c.committed, 'has', 'have')} committed to a college` : null,
      c.withClub > 0 ? `${c.withClub} ${verb(c.withClub, 'is', 'are')} tied to a club` : null,
      c.withProfile > 0 ? `${c.withProfile} ${verb(c.withProfile, 'has', 'have')} a recruiting profile` : null,
    ].filter((p): p is string => p !== null),
  );
}

/**
 * A region's sentence: "Northern California: 130 players at 30 schools. Of them, 16 have committed
 * to a college, …". It never counts the schools with nobody listed.
 */
export function regionSummary(name: string, c: RecruitingCounts): string {
  if (c.players === 0) return `${name}: no player is listed yet.`;
  return `${name}: ${plural(c.players, 'player')} at ${plural(c.schools, 'school')}. Of them, ${breakdownWords(c)}.`;
}

/** The page's one-paragraph answer: what it gathers, then how many, and of what kind. */
export function ledeWords(trackedTeams: number, c: RecruitingCounts): string {
  const jv = c.jvWithProfile ?? 0;
  const jvWhat = (c.jvWithClub ?? 0) > 0 ? 'a recruiting profile or a youth club' : 'a recruiting profile';
  const opening =
    jv > 0
      ? `Every player on this site’s ${trackedTeams} varsity rosters with a recruiting profile, a youth club or a college commitment that a public page shows, and every JV player with ${jvWhat}, school by school.`
      : `Every player on this site’s ${trackedTeams} varsity rosters with a recruiting profile, a youth club or a college commitment that a public page shows, school by school.`;
  if (c.players === 0) return `${opening} No public page we found shows one for a player here yet.`;
  return `${opening} ${plural(c.players, 'player')} from ${plural(c.schools, 'school')} ${c.players === 1 ? 'is' : 'are'} listed: ${breakdownWords(c)}.`;
}

/**
 * A school's listed players in alphabetical order, by last name and then full name (the roster's byName,
 * src/domain/players/roster-row.ts sortedPlayers), not the roster's jersey order (owner's request, 2026-12-16). A row whose
 * person the rosters do not hold by its key sorts by its shown name's last word.
 */
function alphabetical<R extends { key: string; name: string }>(rows: readonly R[], people: ReadonlyMap<string, { lastName: string | null; fullName: string }>): R[] {
  const keyOf = (r: R): [string, string] => {
    const p = people.get(r.key);
    if (p) return [p.lastName ?? p.fullName, p.fullName];
    const plain = r.name.replace(/\s*"[^"]*"\s*/g, ' ').trim();
    return [plain.split(/\s+/).at(-1) ?? plain, plain];
  };
  return rows
    .map((r) => ({ r, k: keyOf(r) }))
    .sort((a, b) => a.k[0].localeCompare(b.k[0]) || a.k[1].localeCompare(b.k[1]))
    .map(({ r }) => r);
}

/** `/recruiting`: region → league → school, each school's listed players alphabetical (varsity, then JV). */
export function buildRecruitingView(): RecruitingView {
  const trackedTeams = getRosters().teams.length;
  const all: RecruitingRow[] = [];
  const schoolsWithRows = new Set<string>();

  const regions: RecruitingRegion[] = REGIONS.map((region) => {
    const regionRows: RecruitingRow[] = [];
    let regionSchools = 0;
    const leagues: RecruitingLeague[] = getTeamsGrouped(region.id).flatMap(({ leagues: ls }) =>
      ls.flatMap(({ league, divisions }): RecruitingLeague[] => {
        const teams = divisions
          .flatMap((d) => d.teams)
          .slice()
          .sort((a, b) => a.name.localeCompare(b.name));
        const schools: RecruitingSchool[] = [];
        for (const team of teams) {
          const view = buildRosterView(team.slug);
          const varsity = new Map((getEnrichedTeamRoster(team.slug)?.players ?? []).map((p) => [p.key, p]));
          const jv = new Map((getJvRoster(team.slug)?.players ?? []).map((p) => [p.key, p]));
          const rows = [
            ...alphabetical((view?.rows ?? []).filter(hasAny), varsity).map(recruitingRow),
            ...alphabetical(
              (buildTeamJvRosterView(team.slug)?.rows ?? []).filter((r) => r.profiles.length > 0 || r.clubs.length > 0),
              jv,
            ).map(jvRecruitingRow),
          ];
          if (rows.length === 0) continue;
          const href = `/teams/${team.slug}#roster`;
          schools.push({ slug: team.slug, id: team.slug, name: team.name, href, meta: schoolMeta(rows), rows });
          schoolsWithRows.add(team.slug);
          regionRows.push(...rows);
          all.push(...rows);
        }
        if (schools.length === 0) return [];
        regionSchools += schools.length;
        const players = schools.reduce((n, s) => n + s.rows.length, 0);
        return [
          {
            id: league.id,
            title: leagueHeading(league.id),
            meta: `${plural(players, 'player')} at ${plural(schools.length, 'school')}`,
            schools,
          },
        ];
      }),
    );
    const counts = { ...countRows(regionRows), schools: regionSchools };
    return { id: region.id, name: region.name, summary: regionSummary(region.name, counts), leagues };
  });

  const counts: RecruitingCounts = { ...countRows(all), schools: schoolsWithRows.size };
  return {
    lede: ledeWords(trackedTeams, counts),
    regions,
    trackedTeams,
    counts,
    profilesCheckedOn: dateWithYear(getRosterEnrichment().capturedAt),
    clubsCheckedOn: dateWithYear(getClubsFile().capturedAt),
    commitsCheckedOn: dateWithYear(getCommitsFile().capturedAt),
    researched: {
      // The varsity rounds are told in the overlay's notes; their pages are this build's people's accounts.
      profiles: isResearched(getRosterEnrichment().notes, accountCount()) ||
        // The JV lists' profiles are listed here too: their file holding research is research.
        isResearched(
          getJvProfilesFile().notes,
          getJvProfilesFile().teams.reduce((n, t) => n + t.players.reduce((m, p) => m + p.profiles.length, 0), 0),
        ),
      clubs: clubsResearched(),
      commits: isResearched(getCommitsFile().notes, getCommitsFile().commitments.length),
    },
  };
}
