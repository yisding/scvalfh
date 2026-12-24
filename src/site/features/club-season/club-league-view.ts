/**
 * A club's teams in the NCVA league on its page and on /clubs (docs/MULTI-SPORT.md, "Club volleyball on the volleyball
 * build", "One club page, and what the other sports get", and "Ready to build", item 6; DESIGN §17.7). The
 * club's page, `/clubs/<slug>`, is the one home of the club in the league: the event has no club pages of its own.
 *
 *   - `clubLeagueView(slug, ties)`: the club's teams in each season the build's event files hold, newest first, one
 *     section a season with each team once in it (a code in two events of a season is one team with one page), by age
 *     group oldest first, each team by its page's title (`teamTitle`: twins told apart by code) linking its season page
 *     (`/clubs/<slug>/<season>/<team>`), with its standing in each age group with published standings, its next day of
 *     play from the days its page lists (never a day of a round or an event whose results are not public), and how many
 *     of this site's tracked players its page lists; and the grouping of the page's players by team
 *     (src/domain/clubs/club-team-groups.ts): a team's players are `teamSeasonPlayers` (src/site/features/club-season/league/team-players.ts),
 *     the very list its season page prints, so the two pages list the same players by the same function.
 *   - `clubIndexLeagueLines()` and `leagueClubsNote()`: what /clubs gains, each club's count of teams in each season and
 *     one line a season counting the clubs with no record here, which are not listed.
 *
 * Every function gives nothing outside the volleyball build (`leagueEntries()` is [] there and `clubTeamGroups` is off),
 * so the other builds' club pages are what they were. The event files are read through src/store/club-season/ncva.ts at build time,
 * inside a render or `generateMetadata`, never at a module's top.
 *
 * Privacy (DESIGN §17.2, §41.4). A team's players are rows of this site's tracked rosters and JV lists, by the roster's
 * spelling, with the school; the grade, the status words and the sources are on the team's page. A team's list is never
 * called the team's roster. The pages add no coach's, official's or staff member's name; a team's name is printed as
 * the NCVA gives it, which for many teams holds a coach's first name ("Red Rock 18 Katie - Redwood City").
 */
import { dateWithYear } from '../../../core/dates';
import { plural } from '../../../core/words';
import type { ClubPageView } from '../../shared/clubs/club-page';
import { groupByTeam, type GroupingTie } from '../../../domain/clubs/club-team-groups';
import { ageGroupPath, ageGroupTitle, teamPath } from '../../../domain/club-season/addresses';
import { leagueOf, type LeagueAgeGroup } from '../../../domain/club-season/league-index';
import { teamSeason } from '../../../domain/club-season/team-season';
import { pacificDay, type NcvaTeam } from '../../../domain/club-season/ncva-event-schema';
import { type NcvaEventEntry } from '../../../domain/club-season/ncva-event-files';
import { HAS_CLUB_TEAM_GROUPS } from '../../../catalog/sports/features';
import { BUILD_INSTANT } from '../../layout/build-instant';
import { clubHasRecord, leagueEntries, teamTitle, type TeamInEvent } from './league/entries';
import { eventWords, readStamp, stampLine } from './league/league-words';
import { teamSeasonPlayers } from './league/team-players';

/** A player under a team: her name, linking her row on the school's team page, and the school. */
export interface ClubTeamPlayer {
  key: string;
  name: string;
  /** `/teams/<school>#player-…` (a JV player's: `#jv-roster`), as the team's page links it. */
  href: string;
  school: string;
  jv: boolean;
}

export interface ClubLeagueTeam {
  key: string;
  name: string;
  /** Its season page: every team listed here has one (a team of the club has a club record). */
  href: string;
  /** The events it is in, when its season has more than one: 'NCVA Girls Power League 2025-26'; null otherwise. */
  events: string | null;
  /** 'Place 3 of 32', then '18/17 League: place 5 of 40' for another age group it is entered in; [] for none given. */
  places: string[];
  /** 'Next day of play: Jan 9, 2027', or null when it has no day to come. */
  next: string | null;
  /** How many tracked players its page lists. */
  playerCount: number;
  /** Its page's players, when the club's players are grouped by team; null otherwise (the count alone). */
  players: ClubTeamPlayer[] | null;
}

export interface ClubLeagueAgeGroup {
  key: string;
  /** '16s', '18 Championship'. */
  title: string;
  /** The age group's page (its standings and rounds). */
  href: string;
  teams: ClubLeagueTeam[];
}

export interface ClubLeagueSeason {
  /** The section's id: 'teams-2025-26'. */
  id: string;
  /** '2025-26 teams': the season said, never assumed (a team is last season's until this season's file holds it). */
  heading: string;
  /** 'NCVA Girls Power League 2025-26': the season's events with a team of the club, joined by 'and'. */
  event: string;
  /** 'Scores as of Dec 11, 2026, 11:12 PM PT, from the NCVA’s results on TM2Sign' */
  stamp: string;
  teamCount: number;
  ageGroups: ClubLeagueAgeGroup[];
}

export interface ClubLeagueView {
  seasons: ClubLeagueSeason[];
  /** Whether the page's players are grouped by team (the two-thirds rule). */
  grouped: boolean;
  /** The keys of the page's rows listed under the club, with no team: every row when not grouped. */
  rest: ReadonlySet<string>;
  /** How many of the page's rows are listed under a team (0 when not grouped). */
  underTeams: number;
}

/** The oldest age an age group holds: 18 for '18/17 League', 16 for '16'. */
function oldest(ag: LeagueAgeGroup): number {
  return Math.max(...ag.ageGroup.ages);
}

type League = ReturnType<typeof leagueOf>;

/** The age group a team is listed under: its first row's (a 17s team entered in 17 Championship and 18/17 League is a 17s team). */
function homeAgeGroup(league: League, team: NcvaTeam): LeagueAgeGroup {
  return league.ageGroups.find((a) => a.ageGroup.id === team.rows[0].ageGroupId)!;
}

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/**
 * The team's standing in each age group of one event that has published standings, one line a row, as its page gives
 * them (`buildTeamView`'s standing lines): 'Place 15 of 55' in its own age group, '18/17 League: place 66 of 128' in
 * another, 'No place given' or 'Not in the NCVA’s standings' when the age group's standings have no place for it. A
 * team with two rows in one age group gets a line for each, by the name it is entered under ('16s as Vision 16 Blue:
 * place 3 of 40'). An age group with no standings (none published yet, or a round whose results are not public: the
 * file then holds none, src/domain/club-season/ncva-event-schema.ts) gives no line. `event` prefixes each line when the season has two events.
 */
function placeWords(league: League, team: NcvaTeam, home: LeagueAgeGroup, event: string | null): string[] {
  const out: string[] = [];
  for (const ag of [home, ...league.ageGroups.filter((a) => a !== home)]) {
    if (ag.standings.length === 0) continue;
    const rows = team.rows.filter((r) => r.ageGroupId === ag.ageGroup.id);
    for (const row of rows) {
      const line = ag.standings.find((s) => s.team === row.id);
      const words = !line ? 'not in the NCVA’s standings' : line.place === null ? 'no place given' : `place ${line.place} of ${ag.standings.length}`;
      const as = rows.length > 1 ? ` as ${row.name}` : '';
      out.push(ag === home && !as && event === null ? capital(words) : `${event === null ? '' : `${event}, `}${ageGroupTitle(ag.ageGroup)}${as}: ${words}`);
    }
  }
  return out;
}

/**
 * The team's first day of play on or after the build's day (Pacific), from the days its page lists (`teamSeason`: a
 * match of a round whose results are not public, or of an event whose results are not, is left out, so its day is
 * too); null when none is to come.
 */
function nextDay(events: readonly { league: League; team: NcvaTeam }[], today: string): string | null {
  let next: string | null = null;
  for (const { league, team } of events) {
    for (const { day } of teamSeason(league, team).days) {
      if (day >= today && (next === null || day < next)) next = day;
    }
  }
  return next === null ? null : `Next day of play: ${dateWithYear(`${next}T12:00:00`)}`;
}

/** The club's teams of one event, in the file's (slug) order. */
function clubTeams(entry: NcvaEventEntry, slug: string): NcvaTeam[] {
  return entry.file.teams.filter((t) => t.clubSlug === slug);
}

/** The build's event files by season, newest first, each season's in the registry's order. */
function seasonsOf(entries: readonly NcvaEventEntry[]): { season: string; entries: NcvaEventEntry[] }[] {
  const out: { season: string; entries: NcvaEventEntry[] }[] = [];
  for (const e of entries) {
    const s = out.find((x) => x.season === e.season);
    if (s) s.entries.push(e);
    else out.push({ season: e.season, entries: [e] });
  }
  return out.sort((a, b) => (a.season < b.season ? 1 : a.season > b.season ? -1 : 0));
}

/** 'NCVA Girls Power League 2025-26', or two events joined: 'NCVA Girls Power League 2025-26 and NCVA …'. */
function eventsWords(entries: readonly NcvaEventEntry[]): string {
  return entries.map(eventWords).join(' and ');
}

/** The earliest read of a season's files, as the team page stamps it. */
function seasonStamp(entries: readonly NcvaEventEntry[]): string {
  return [...entries.map((e) => e.file.fetchedAt)].sort()[0];
}

/**
 * A club's teams of one season, each once (a code in two events of a season is one team with one page, `teamParams`),
 * with the events it is in, in the registry's order.
 */
function seasonTeams(entries: readonly NcvaEventEntry[], slug: string): { slug: string; events: TeamInEvent[] }[] {
  const out: { slug: string; events: TeamInEvent[] }[] = [];
  for (const entry of entries) {
    for (const team of clubTeams(entry, slug)) {
      const t = out.find((x) => x.slug === team.slug);
      if (t) t.events.push({ entry, team });
      else out.push({ slug: team.slug, events: [{ entry, team }] });
    }
  }
  return out;
}

/**
 * The club's teams in the league and its players grouped by them, or null when the build shows no league (every build
 * but volleyball's) or the club has no team in any event file. `ties` are the rows the page lists (their keys are
 * src/site/shared/clubs/club-page.ts `ClubPlayerRow.key`, as a team page's `TeamPlayerView.key`) with their ties' status.
 * One section a season, each team once in it however many of the season's events it is in, as it has one page.
 */
export function clubLeagueView(slug: string, ties: readonly GroupingTie[], now: string = BUILD_INSTANT): ClubLeagueView | null {
  if (!HAS_CLUB_TEAM_GROUPS) return null;
  const seasons = seasonsOf(leagueEntries())
    .map((s) => ({ ...s, entries: s.entries.filter((e) => clubTeams(e, slug).length > 0) }))
    .filter((s) => s.entries.length > 0);
  if (seasons.length === 0) return null;
  const today = pacificDay(now);

  type Built = {
    season: string;
    key: string;
    events: { entry: NcvaEventEntry; team: NcvaTeam; league: League }[];
    home: LeagueAgeGroup;
    players: ReturnType<typeof teamSeasonPlayers>;
  };
  const built: Built[] = seasons.flatMap(({ season, entries }) =>
    seasonTeams(entries, slug).map((t): Built => {
      const events = t.events.map((e) => ({ ...e, league: leagueOf(e.entry.file) }));
      return {
        season,
        key: `${season}\n${t.slug}`,
        events,
        home: homeAgeGroup(events[0].league, events[0].team),
        // The list the team's page prints: the union over the season's events.
        players: teamSeasonPlayers(slug, season, t.slug),
      };
    }),
  );
  const grouping = groupByTeam(
    ties,
    built.map((b) => ({ key: b.key, age: oldest(b.home), members: b.players.map((p) => p.key) })),
  );
  const byKey = new Map(built.map((b) => [b.key, b] as const));
  const mine = new Set(ties.map((t) => t.key));

  const sections = seasons.map(({ season, entries }): ClubLeagueSeason => {
    const several = entries.length > 1;
    const teams = grouping.teams.map((g) => byKey.get(g.key)!).filter((b) => b.season === season);
    // An age group strip by its name ('16s'), linking the first of the season's events that has it.
    const strips: ClubLeagueAgeGroup[] = [];
    const order = new Map<ClubLeagueAgeGroup, [number, number, number]>();
    for (const b of teams) {
      const first = b.events[0];
      const title = ageGroupTitle(b.home.ageGroup);
      let ag = strips.find((a) => a.title === title);
      if (!ag) {
        ag = {
          key: several ? b.home.slug : String(b.home.ageGroup.id),
          title,
          href: ageGroupPath(season, first.entry.info.key, b.home),
          teams: [],
        };
        // Oldest first, then the event's order, then the file's order of its age groups.
        order.set(ag, [-oldest(b.home), entries.indexOf(first.entry), first.league.ageGroups.indexOf(b.home)]);
        strips.push(ag);
      }
      ag.teams.push({
        key: b.events[0].team.slug,
        name: teamTitle(b.events, season),
        href: teamPath(season, first.team, clubHasRecord)!,
        events: several ? eventsWords(b.events.map((e) => e.entry)) : null,
        places: b.events.flatMap((e) => placeWords(e.league, e.team, homeAgeGroup(e.league, e.team), several ? e.entry.info.title : null)),
        next: nextDay(b.events, today),
        playerCount: b.players.length,
        players: grouping.grouped
          ? b.players.map((p) => ({ key: p.key, name: p.name, href: p.school.href, school: p.school.name, jv: p.facts.includes('JV') }))
          : null,
      });
    }
    strips.sort((x, y) => {
      const [a, b] = [order.get(x)!, order.get(y)!];
      return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    });
    // Within an age group, by name: "Vision 16 Blue" before "Vision 16 Gold".
    for (const ag of strips) ag.teams.sort((x, y) => x.name.localeCompare(y.name));
    return {
      id: `teams-${season}`,
      heading: `${season} teams`,
      event: eventsWords(entries),
      stamp: stampLine(seasonStamp(entries)),
      teamCount: teams.length,
      ageGroups: strips,
    };
  });

  const restSet = new Set(grouping.rest);
  return {
    seasons: sections,
    grouped: grouping.grouped,
    rest: restSet,
    underTeams: grouping.grouped ? [...mine].filter((k) => !restSet.has(k)).length : 0,
  };
}

/** What /clubs prints for one club: one line a season it has teams in ('49 teams in the NCVA Girls Power League 2025-26'); [] outside volleyball or for a club with none. */
export function clubIndexLeagueLines(slug: string): string[] {
  if (!HAS_CLUB_TEAM_GROUPS) return [];
  return seasonsOf(leagueEntries()).flatMap(({ entries }) => {
    const mine = entries.filter((e) => clubTeams(e, slug).length > 0);
    const n = seasonTeams(mine, slug).length;
    return n > 0 ? [`${plural(n, 'team')} in the ${eventsWords(mine)}`] : [];
  });
}

/** The club page's description's sentence on its teams, or null: 'Its 49 teams in the NCVA Girls Power League 2025-26 are listed, each linking its page.' */
export function clubLeagueDescription(slug: string): string | null {
  const lines = clubIndexLeagueLines(slug);
  return lines.length === 0 ? null : `Its ${lines.join(' and ')} are listed, each linking its page.`;
}

/**
 * /clubs' one line a season: how many teams of the clubs with a record here it had, and the clubs with no record,
 * counted and not listed (the plan: "The 56 league clubs with no record are counted in one line, not listed"), with
 * the read's stamp; a team in two events of the season is counted once. [] outside volleyball.
 */
export function leagueClubsNote(): string[] {
  if (!HAS_CLUB_TEAM_GROUPS) return [];
  return seasonsOf(leagueEntries()).map(({ entries }) => {
    const teams = new Map<string, NcvaTeam>();
    for (const e of entries) for (const t of e.file.teams) if (!teams.has(t.slug)) teams.set(t.slug, t);
    const all = [...teams.values()];
    const withRecord = all.filter((t) => t.clubSlug !== null);
    const without = all.filter((t) => t.clubSlug === null);
    const clubs = new Set(withRecord.map((t) => t.clubSlug));
    const others = new Set(without.map((t) => t.club ?? t.name));
    return (
      `The ${eventsWords(entries)} had ${plural(all.length, 'team')}: ${withRecord.length} of the ${plural(clubs.size, 'club')} above that count ` +
      `teams in it, and ${without.length} of ${plural(others.size, 'club')} with no record here, which are not listed. ` +
      `Teams as of ${readStamp(seasonStamp(entries))}, from the NCVA’s results on TM2Sign.`
    );
  });
}

/**
 * The club page's view with only the rows listed under the club (`rest`): each status group keeps its rows with no team,
 * a group left empty goes, and the earlier group says "or not known to be current" only while it still holds such a row.
 */
export function withoutTeamRows(view: ClubPageView, rest: ReadonlySet<string>): ClubPageView {
  const groups = view.groups
    .map((g) => {
      const rows = g.rows.filter((r) => rest.has(r.key));
      if (g.id !== 'other') return { ...g, rows };
      return { ...g, rows, heading: rows.some((r) => r.statusKind === 'unknown') ? 'Earlier, or not known to be current' : 'Earlier' };
    })
    .filter((g) => g.rows.length > 0);
  return { ...view, groups };
}
