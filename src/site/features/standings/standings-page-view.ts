/**
 * The page data for /standings and /standings/<league>, assembled once from `src/store/season/`, plus the
 * `leaderLine` rows the root and /standings OG cards print.
 *
 * This module reads the snapshot; the view builders it calls (division/division-view.ts, overview-view.ts,
 * page-footnotes.ts) are pure, so a test can run them without an `fs` read.
 *
 * "Today" is never `Date.now()`: the through-date comes from the games themselves and the stamp comes from
 * `snapshot.fetchedAt`, so two builds of the same snapshot are byte-identical.
 */

import { orderValueShort } from '../../../domain/standings/order';
import {
  getGamesPlayedSpread,
  getMissingOfficialResults,
  getStandingContext,
  getStandings,
} from '../../../store/season/standings';
import { getCrossCheck } from '../../../store/season/source-report';
import { getToday } from '../../../store/season/snapshot';
import { getGames, getLastLeagueResultDate, getNonLeagueFinalsPlayed } from '../../../store/season/games';
import { getLeagueSummaries, getLeagueSummary, type LeagueSummary } from '../../../store/season/leagues';
import { getTeams } from '../../../store/season/teams';
import { isPlayoffPictureReady } from '../../../store/season/postseason';
import { plural } from '../../../core/words';
import { shortDate } from '../../../core/dates';
import { REGIONS } from '../../../catalog/leagues/config/sections';
import { getLeague, isIndependentLeague, leagueOfDivision } from '../../../catalog/leagues/leagues';
import { leaguePlayStarts } from '../../../catalog/leagues/league-rules';
import { standaloneName } from '../../../catalog/leagues/league-names';
import type { DivisionId, LeagueId, RegionId } from '../../../model/ids';
import type { Game } from '../../../model/game';
import { buildDivisionView, type DivisionView } from './division/division-view';
import { buildOverviewDivision, overviewOutline, type OverviewSection } from './overview-view';
import type { LeaderLine } from './leader-lines';
import { unevenGpFootnote } from './page-footnotes';

export interface StandingsPageView {
  /** `LeagueConfig.membershipNote`, printed under the page header (EAL); null for most leagues. */
  membershipNote: string | null;
  views: DivisionView[];
  leaders: LeaderLine[];
  /** Uneven-GP footnotes, one per table that needs one (`<heading>: ` prefixed when there are several tables). */
  unevenGp: string[];
  /** Set only before league play has produced a result — DESIGN §8's preseason / non-league state. */
  notice: { heading: string; body: string } | null;
}

/** Counted finals of a division whose score came from si.com (the † footnote's n). */
function backfilledGames(division: DivisionId): number {
  return getGames({ division, leagueOnly: true, status: 'final' }).filter(
    (g: Game) => g.countsFor === division && g.provenance.scores === 'sblive',
  ).length;
}

/** League games of this division's table in one status. */
function divisionGames(division: DivisionId, status: Game['status']): number {
  return getGames({ division, leagueOnly: true, status }).filter((g) => g.countsFor === division).length;
}

function buildDivisionStandingsView(division: DivisionId): DivisionView {
  return buildDivisionView({
    division,
    standings: getStandings(division),
    teams: getTeams(),
    crossCheck: getCrossCheck({ league: leagueOfDivision(division).id }),
    context: getStandingContext(division),
    missing: getMissingOfficialResults(division),
    backfilledGames: backfilledGames(division),
    throughDate: getLastLeagueResultDate({ division }),
    leagueFinals: divisionGames(division, 'final'),
    pendingLeagueGames: divisionGames(division, 'score-pending'),
    pictureReady: isPlayoffPictureReady(leagueOfDivision(division).id),
  });
}

/**
 * The leaders of one table: every team at place 1 with results. Exported for the root OG card
 * (app/opengraph-image.tsx), which prints the same row as the /standings card through
 * `leaderClause`.
 */
export function leaderLine(division: DivisionId, heading: string | null): LeaderLine {
  const teams = getTeams();
  const top = getStandings(division).filter((s) => s.hasReportedResults && s.computed.place === 1);
  return {
    heading,
    teams: top.map((s) => ({
      // shortName: "Convent of the Sacred Heart" wraps to three lines on an OG card.
      name: teams.find((t) => t.id === s.teamId)?.shortName ?? s.slug,
      pts: s.computed.pts,
      order: orderValueShort(leagueOfDivision(division).rules, s.computed),
      slug: s.slug,
    })),
  };
}

export function buildStandingsPageView(leagueId: LeagueId): StandingsPageView {
  const league = getLeagueSummary(leagueId);
  if (!league) throw new Error(`src/site/features/standings/standings-page-view.ts: unknown league ${leagueId}`);
  const views = league.divisions.map((d) => buildDivisionStandingsView(d.id));
  const several = league.divisions.length > 1;

  const unevenGp: string[] = [];
  for (const d of league.divisions) {
    const prefix = several && d.heading ? `${d.heading}: ` : '';
    const uneven = unevenGpFootnote(leagueId, getGamesPlayedSpread(d.id));
    if (uneven) unevenGp.push(`${prefix}${uneven}`);
  }

  return {
    membershipNote: getLeague(leagueId).membershipNote,
    views,
    leaders: league.divisions.map((d) => leaderLine(d.id, d.heading)),
    unevenGp,
    notice: buildNotice(leagueId, views),
  };
}

/** The day of the league's first listed game that can count for a table; undefined when none is listed. */
function firstCountedDay(leagueId: LeagueId): string | undefined {
  return getGames({ league: leagueId, leagueOnly: true })
    .filter((g) => g.status !== 'postponed' && !g.isDateTba)
    .map((g) => g.dateKey)
    .sort()[0];
}

/** The day league play starts: the config's, or an earlier one a league game was moved up to. */
function leagueStartDay(leagueId: LeagueId): string {
  const configured = leaguePlayStarts(leagueId);
  const first = firstCountedDay(leagueId);
  return first !== undefined && first < configured ? first : configured;
}

/**
 * The heading of an independents' notice. A group has no league play, only games against each other, and its short name
 * is an adjective, so the sentence names the group (`standaloneName`). The config's `leaguePlay.first` is the day those
 * games begin to count, which need not have one, so the first game's date is read from the games listed.
 */
function independentsNoticeHeading(leagueId: LeagueId): string {
  const group = standaloneName(leagueId);
  const first = firstCountedDay(leagueId);
  return first === undefined
    ? `Games between two of ${group} count from ${shortDate(leaguePlayStarts(leagueId))}.`
    : `The first counted game between two of ${group} ${first < getToday() ? 'was' : 'is'} ${shortDate(first)}.`;
}

/**
 * Before league play has produced a published result the tables are structurally complete but
 * numerically empty, and a reader deserves to be told why in a full sentence rather than left to
 * infer it from a table of em dashes (DESIGN §8, rows 1 and 2). Exported for
 * tests/site/features/standings/standings-view.test.ts, which pins the copy no league's live tables reach today.
 */
export function buildNotice(leagueId: LeagueId, views: DivisionView[]): StandingsPageView['notice'] {
  if (views.some((v) => v.leagueFinals > 0)) return null;
  const nonLeagueFinals = getNonLeagueFinalsPlayed(leagueId);
  return {
    heading: isIndependentLeague(leagueId)
      ? independentsNoticeHeading(leagueId)
      : `${getLeague(leagueId).shortName} league play starts ${shortDate(leagueStartDay(leagueId))}.`,
    body: `These tables count league games only, so no team has a record until the first league result is published${
      nonLeagueFinals > 0
        ? `. The ${plural(nonLeagueFinals, 'non-league game')} played so far ${
            nonLeagueFinals === 1 ? 'is' : 'are'
          } on the schedule`
        : ''
    }.`,
  };
}

// ---------------------------------------------------------------- the /standings overview

/** One region's half of /standings (DESIGN §24.3): its sections, wrapped in `<div id="<region>">`. */
export interface StandingsOverviewRegion {
  id: RegionId;
  sections: OverviewSection[];
}

export interface StandingsOverviewView {
  /** NorCal, then SoCal: the same sections, split by region for the page's region wrappers. */
  regions: StandingsOverviewRegion[];
  /** Per league, each table's leaders (OG card, metadata); the LA independents' table included. */
  leaders: Array<{ league: LeagueSummary; lines: LeaderLine[] }>;
  throughDate: string | null;
}

export function buildStandingsOverviewView(): StandingsOverviewView {
  const teams = getTeams();
  const leagues = getLeagueSummaries();
  const sections = overviewOutline(
    leagues.map((l) => l.id),
    (division) =>
      buildOverviewDivision({
        division,
        standings: getStandings(division),
        teams,
        throughDate: getLastLeagueResultDate({ division }),
        pictureReady: isPlayoffPictureReady(leagueOfDivision(division).id),
      }),
  );
  return {
    regions: REGIONS.map((region) => {
      const ids = new Set<string>(leagues.filter((l) => l.region === region.id).map((l) => l.section.id));
      return { id: region.id, sections: sections.filter((s) => ids.has(s.id)) };
    }),
    leaders: leagues.map((league) => ({
      league,
      lines: league.divisions.map((d) => leaderLine(d.id, d.heading)),
    })),
    throughDate: getLastLeagueResultDate(),
  };
}
