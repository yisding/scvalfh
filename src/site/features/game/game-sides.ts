/**
 * The two sides of a varsity game's page: each team's name, its league record as of this contest and the league results
 * it carried in, and the caption that says when the two records are from.
 *
 * SERVER-ONLY: reads src/store/season.
 */

import { leagueOfDivision } from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { monthDay, shortDate } from '../../../core/dates';
import { gameHref } from '../../../domain/games/game-id';
import { recordString } from '../../../domain/games/record-words';
import type { Game, GameSide, Outcome } from '../../../model/game';
import type { DivisionId } from '../../../model/ids';
import type { Standing } from '../../../model/standings';
import type { Team } from '../../../model/team';
import { getGameById } from '../../../store/season/games';
import { getStandingFor } from '../../../store/season/standings';
import { getTeamForm } from '../../../store/season/team-form';
import type { GameDisplay, SideView } from '../../shared/games/describe-game';
import type { FormEntry } from '../../shared/games/FormStrip';

export interface GameSideModel {
  /** The display name, from the snapshot. */
  name: string;
  /**
   * The name for a `<title>` and an OG card: the full name, or `shortName` when the full one is
   * too long for a link preview (over 24 characters: "Convent of the Sacred Heart" is 27 and would
   * eat a whole title on its own). The page body uses `name`, except the season-series sentence,
   * which uses the team's short name to match the meeting rows above it.
   */
  label: string;
  /** Present only for one of the teams this site follows; anyone else is a name (DESIGN §8). */
  team: Team | undefined;
  standing: Standing | undefined;
  /**
   * "4-1-0 De Anza" / "10-1-1 MCAL" — the LEAGUE record as of this contest (`recordAsOf`), not
   * today's — or the honest no-results line. `null` for a non-member.
   */
  sub: string | null;
  /** Up to five LEAGUE results BEFORE this contest, oldest first (DESIGN §5.5). */
  formBefore: FormEntry[];
  /** How many league games this side had played before this one — the form caption's subject. */
  playedBefore: number;
  /** This game's result from this side, when it is a final. */
  outcome: Outcome | null;
  /** The side's own page on si.com, when the slug was verified upstream. */
  sbliveUrl: string | undefined;
  /** The DESIGN §5.2 view of this side: glyph, weight, chip. */
  view: SideView;
}

/** Longer than this and a school name crowds out everything else in a link preview. */
const TITLE_NAME_LIMIT = 24;

function labelFor(name: string, team: Team | undefined): string {
  return team && name.length > TITLE_NAME_LIMIT ? team.shortName : name;
}

/** `De Anza` | `MCAL`: the division heading, or the league short name for a single-division league. */
function scopeOf(division: DivisionId): string {
  return divisionHeading(division) ?? leagueOfDivision(division).shortName;
}

/** A W-L-T record as `recordString` prints it, plus the game count the no-results rule keys on. */
export interface RecordAsOf {
  gp: number;
  w: number;
  l: number;
  t: number;
}

/**
 * A side's LEAGUE record at this contest's point in the season (G-1).
 *
 * Never today's standing: a September final would read "7-0-0" for a team that was 2-0-0 that
 * afternoon. The cut is made the way `formBefore` makes
 * it — by position in the team's own league list, so a same-day doubleheader cannot leak — but it
 * is INCLUSIVE of this contest when it is a final: the scoreboard shows the result, so the record
 * beside it already contains it. Anything not yet decided cuts before it ("going in"). A contest
 * that does not count for the side's table (non-league or postseason) is not in that list, so it
 * falls back to the league games dated strictly before it. A postponed game has no date to measure
 * from and keeps the current standing.
 *
 * A regular-season NON-LEAGUE contest keeps the current standing too. It is not in either side's
 * table, so there is no point in the league season it belongs to, and most of them are played
 * before league play opens: measured by date, both sides read "No league results yet" on nearly
 * every one. What a reader wants beside a non-league score is how each team is doing in its own
 * league, so the caption says "to date" (`recordsCaptionFor`).
 *
 * Only results with an outcome count (a played game with no published score is neither a W nor an
 * L) — the rule `src/domain/standings/engine.ts` tallies `computed` by — so for a team's latest league final this
 * equals `standing.computed` (tests/site/features/game/game-view-asof.test.ts holds that).
 *
 * `undefined` for a side outside the team registry.
 */
export function recordAsOf(game: Game, side: GameSide): RecordAsOf | undefined {
  if (!side.slug) return undefined;
  if (game.status === 'postponed' || isRegularNonLeague(game)) {
    const computed = getStandingFor(side.slug)?.computed;
    return computed ? { gp: computed.gp, w: computed.w, l: computed.l, t: computed.t } : undefined;
  }
  const form = getTeamForm(side.slug);
  if (!form) return undefined;
  const index = form.leagueGames.findIndex((g) => g.contestId === game.contestId);
  const upTo =
    index >= 0
      ? form.leagueGames.slice(0, game.status === 'final' ? index + 1 : index)
      : form.leagueGames.filter((g) => g.date < game.dateKey);
  const record: RecordAsOf = { gp: 0, w: 0, l: 0, t: 0 };
  for (const g of upTo) {
    if (g.outcome === null) continue;
    record.gp += 1;
    if (g.outcome === 'W') record.w += 1;
    else if (g.outcome === 'L') record.l += 1;
    else record.t += 1;
  }
  return record;
}

/** Not in any league table and not postseason: its scoreboard records are today's (`recordAsOf`). */
function isRegularNonLeague(game: Game): boolean {
  return game.countsFor === null && game.postseason === null;
}

function subFor(
  record: RecordAsOf | undefined,
  team: Team | undefined,
  standing: Standing | undefined,
): string | null {
  if (!team) return null;
  const scope = scopeOf(team.division);
  // The two no-record lines are longer than any record, so at phone widths they wrap: no-break
  // spaces inside the scope keep "El Camino" / "Mt. Hamilton" whole and move the break to the "·".
  // Only here — the record line is compared to a plain-space string (game-view-asof test 1).
  const unbroken = scope.replace(/ /g, '\u00a0');
  // DESIGN §8's missing-data line is for a team the sources have NOTHING for. Never 0-0-0.
  if (!standing?.hasReportedResults) return `No league results reported · ${unbroken}`;
  // Results exist, just none by this date — a first league game still to play. Saying "not
  // reported" here read as missing data about a team that went on to post a record; FormGoingIn words the same case as "no league result before this date".
  if (!record || record.gp === 0) return `No league results yet · ${unbroken}`;
  return `${recordString(record)} ${scope}`;
}

/** The scoreboard caption — see `GameModel.recordsCaption`. */
export function recordsCaptionFor(
  game: Game,
  display: GameDisplay,
  away: GameSideModel,
  home: GameSideModel,
): string | null {
  const members = [away, home].filter((side) => side.team).length;
  if (members === 0) return null;
  const subject = members === 1 ? 'League record' : 'League records';
  if (game.status === 'postponed' || isRegularNonLeague(game)) return `${subject} to date`;
  if (display.kind === 'final') {
    // A counted final is in each side's league list, so its record includes it; a postseason
    // final is measured by date.
    return game.countsFor !== null
      ? `${subject} after this game`
      : `${subject} as of ${shortDate(game.dateLocal)}`;
  }
  return `${subject} going in`;
}

/**
 * The last five LEAGUE results a side carried into this contest.
 *
 * League games are found by position in the team's own league list, so a same-day doubleheader
 * cannot leak the result of the game being viewed into the form that preceded it. A non-league
 * contest is not in that list, so it falls back to a strict date comparison.
 */
function formBefore(game: Game, side: GameSide): { entries: FormEntry[]; playedBefore: number } {
  if (!side.slug) return { entries: [], playedBefore: 0 };
  const form = getTeamForm(side.slug);
  if (!form) return { entries: [], playedBefore: 0 };
  const index = form.leagueGames.findIndex((g) => g.contestId === game.contestId);
  const before =
    index >= 0
      ? form.leagueGames.slice(0, index)
      : form.leagueGames.filter((g) => g.date < game.dateKey);
  const decided = before.filter((g) => g.outcome !== null);
  const entries: FormEntry[] = decided.slice(-5).map((g) => ({
    outcome: g.outcome as Outcome,
    href: hrefOfContest(g.contestId),
    opponent: g.opponent,
    date: monthDay(g.date),
  }));
  return { entries, playedBefore: decided.length };
}

export function sideModel(game: Game, side: GameSide, view: SideView, display: GameDisplay): GameSideModel {
  const team = side.slug ? getTeamBySlug(side.slug) : undefined;
  const standing = side.slug ? getStandingFor(side.slug) : undefined;
  const { entries, playedBefore } = formBefore(game, side);
  const outcome: Outcome | null =
    display.kind !== 'final'
      ? null
      : view.weight === 'level'
        ? 'T'
        : view.weight === 'winner'
          ? 'W'
          : 'L';
  const name = team ? team.name : side.name;
  return {
    name,
    label: labelFor(name, team),
    team,
    standing,
    sub: subFor(recordAsOf(game, side), team, standing),
    formBefore: entries,
    playedBefore,
    outcome,
    sbliveUrl: team?.external.sbliveGamesUrl,
    view,
  };
}

/** The link to a contest's page, when it is a game the site lists. */
function hrefOfContest(contestId: string): string | undefined {
  const game = getGameById(contestId);
  return game ? gameHref(game) : undefined;
}
