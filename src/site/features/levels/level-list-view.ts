/**
 * A level's lists: a day page's block, a league's part of the hub, a league's calendar, and what a team page's section
 * and the hub's team index say of one school, worked out the same way for whichever Level (level.ts) is handed in.
 * "Today" is the level's own data file's Pacific date. The steps are list-steps.ts.
 */

import { regionOf } from '../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game, GameSide } from '../../../model/game';
import type { LeagueId, RegionId } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { getGameDates } from '../../../store/season/games';
import { teamSectionHref, type Level, type LevelRow } from './level';
import { cappedDays, groupByDay, hasSideInLeague, hubWindow, listCounts, nextGameLabel, recordOf, type DayGroup } from './list-steps';

/** How many of a list's scores another source gave, for the † under it (LevelFootnote.tsx). */
export interface ScoreMarks {
  /** Games with a score from si.com. */
  sbliveScores: number;
  /** Games with a score from a school's own athletics site (src/domain/levels/jv-school-sites.ts). */
  schoolSiteScores: number;
}

export function scoreMarks(games: readonly Game[]): ScoreMarks {
  return {
    sbliveScores: games.filter((g) => g.provenance.scores === 'sblive').length,
    schoolSiteScores: games.filter((g) => g.provenance.scores === 'school-site' && g.status === 'final').length,
  };
}

/** One day's games, by time. */
export interface LevelDayView extends ScoreMarks {
  rows: LevelRow[];
}

/**
 * One day's games of the level; with `region`, only those with a registry side in it (the day page's `#jv` and
 * `#jv-socal` blocks, DESIGN §24.3), and with `league`, only those with a side in that league (a league tab's slice,
 * as `gamesOfLeague` of src/site/features/schedule/day-summary.ts slices the varsity groups). The marks count those
 * games alone. A game with a side in each region would be in both blocks, each the schedule of that region's team.
 */
export function buildLevelDay(level: Level, dateKey: string, scope: { region?: RegionId; league?: LeagueId } = {}): LevelDayView {
  const { region, league } = scope;
  const inRegion = (side: GameSide) => {
    const team = side.slug ? getTeamBySlug(side.slug) : undefined;
    return team !== undefined && regionOf(team.league) === region;
  };
  const games = level.source
    .gamesOn(dateKey)
    .filter(
      (g) => (region === undefined || inRegion(g.home) || inRegion(g.away)) && (league === undefined || hasSideInLeague(g, league)),
    );
  return { rows: games.map(level.row), ...scoreMarks(games) };
}

/** The dates with a day page, read on the first page that asks. */
let varsityDates: ReadonlySet<string> | null = null;

/** `/scores/<date>#jv`: the level's block on a day page; undefined on a date with no varsity game, which has no such page. */
export function dayPageHref(level: Level, dateKey: string, league: LeagueId | undefined): string | undefined {
  varsityDates ??= new Set(getGameDates());
  const anchor = level.dayAnchor(league);
  return anchor !== null && varsityDates.has(dateKey) ? `/scores/${dateKey}#${anchor}` : undefined;
}

/** How far back "latest" and how far ahead "next" look on a hub, in days, and the most rows each shows. */
const HUB_WINDOW_DAYS = 7;
export const HUB_MAX_ROWS = 12;

export interface LevelHubView extends ScoreMarks {
  /** Finals of the last week, newest day first; when the week has none, the latest day with a final. */
  latest: Array<DayGroup<LevelRow>>;
  /** Games of the coming week, soonest first; when the week has none, the next day with a game. */
  next: Array<DayGroup<LevelRow>>;
  /** Listed games in all, and how many are final. */
  games: number;
  finals: number;
  /** `/jv/<league>`: every game of the league at the level, by date. */
  scheduleHref: string;
}

/** One league's part of the level's hub: its latest results and its next games. */
export function buildLevelHub(level: Level, league: LeagueId): LevelHubView {
  const all = level.source.games().filter((g) => hasSideInLeague(g, league));
  const window = hubWindow(all, level.today(), HUB_WINDOW_DAYS);
  const rowsOf = (games: readonly Game[]) => games.map(level.row);
  const latest = cappedDays(groupByDay(window.latest, rowsOf).reverse(), HUB_MAX_ROWS);
  const next = cappedDays(groupByDay(window.next, rowsOf), HUB_MAX_ROWS);
  return {
    latest,
    next,
    games: all.length,
    finals: window.finals.length,
    scheduleHref: `${level.path}/${league}`,
    ...scoreMarks([...latest, ...next].flatMap((d) => d.rows.map((r) => r.game))),
  };
}

export interface LevelCalendarView extends ScoreMarks {
  /** Every game with a side in the league, by date, oldest first. */
  days: Array<DayGroup<LevelRow> & { dayHref: string | undefined }>;
  games: number;
  finals: number;
  /** Not final, dated before today: played or not, no score has been reported. */
  noScore: number;
  toCome: number;
  /** The first date from today on with a game: the page's "Next" link target, or null after the last. */
  nextDateKey: string | null;
}

/** `/jv/<league>`, `/freshman/<league>`: the league's whole season at the level, by date. */
export function buildLevelCalendar(level: Level, league: LeagueId): LevelCalendarView {
  const today = level.today();
  const all = level.source.games().filter((g) => hasSideInLeague(g, league));
  const days = groupByDay(all, (games) => games.map(level.row)).map((day) => ({ ...day, dayHref: dayPageHref(level, day.dateKey, league) }));
  const counts = listCounts(all, today);
  return {
    days,
    games: all.length,
    finals: counts.played,
    noScore: counts.noScore,
    toCome: counts.toCome,
    nextDateKey: days.find((d) => d.dateKey >= today)?.dateKey ?? null,
    ...scoreMarks(all),
  };
}

/** What a team page's section of the level shows, whichever level it is. */
export interface TeamLevelView extends ScoreMarks {
  teamName: string;
  rows: LevelRow[];
  /** Finals. */
  played: number;
  /** Not final, dated today or later. */
  toCome: number;
  /**
   * Not final, dated before today: the day has passed with no score reported. With `played` and `toCome` it accounts
   * for every row, so the counts add up to the list.
   */
  noScore: number;
  /**
   * The team's record over the finals listed, '3-1'; null before its first result. Counted from the rows shown, so it
   * says nothing a reader cannot check against the list.
   */
  record: string | null;
  /** The next game to come ('Mon Nov 23 at Leland'), or null when none is listed. */
  next: string | null;
  /** MaxPreps' schedule page for the school at the level. */
  maxprepsUrl: string | null;
}

/** One team's games as its list: `teamId` is the side they are read from. */
export function teamList(level: Level, games: readonly Game[], teamId: string): Omit<TeamLevelView, 'teamName' | 'maxprepsUrl'> {
  const today = level.today();
  return {
    rows: games.map(level.row),
    ...listCounts(games, today),
    record: recordOf(games, teamId),
    next: nextGameLabel(games, teamId, today),
    ...scoreMarks(games),
  };
}

/** One school of the hub's team index. */
export interface TeamCard {
  team: Team;
  /** `/teams/<slug>#jv`. */
  href: string;
  /** '3-1' once the team has a result at the level, else null. */
  record: string | null;
  next: string | null;
  /** Listed games at the level, and how many are final. */
  games: number;
  finals: number;
  /** The team that plays the school's slot at the level, when it fields none of its own (York for Santa Catalina's JV). */
  slotName: string | null;
}

export function teamCard(level: Level, team: Team, view: TeamLevelView | null, slotName: string | null = null): TeamCard {
  return {
    team,
    href: teamSectionHref(level, team.slug),
    record: view?.record ?? null,
    next: view?.next ?? null,
    games: view?.rows.length ?? 0,
    finals: view?.played ?? 0,
    slotName,
  };
}
