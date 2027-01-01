/**
 * An unbracketed league's section of /playoffs (the EAL's Super Regional, `#eal`): its result in a sentence, its games
 * by day as MaxPreps lists them, and its bracket once config holds the day's game schedule.
 *
 * The Northern Section publishes no format, no pairings and no bracket (Guidelines 2026-28 §IV), so without that
 * schedule nothing here draws a bracket or names a seed. The games are the ones src/domain/games/classify.ts tags
 * 'league-postseason' (between two of the league's teams, from the event's first day on). A day is headed by the rounds
 * its games' own rows name, since MaxPreps writes the round in the location field ("Semi Final", "Championship Final";
 * src/domain/postseason/round-from-venue.ts) and one day can hold two; else by its date alone. MaxPreps enters the
 * results the day after (2025-11-01's on 2025-11-02; docs/DATA-SOURCES.md §1.4), which the sentence for an empty list
 * says.
 *
 * Pure: held by tests/site/features/playoffs/unbracketed-champion.test.ts, unbracketed-finish.test.ts beside it, and
 * tests/site/routes/eal-views.test.ts.
 */

import type { LeagueConfig, ShootoutInference } from '../../../catalog/leagues/config/shape';
import { getLeague, sectionOf } from '../../../catalog/leagues/leagues';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { shortDate } from '../../../core/dates';
import { listWords } from '../../../core/words';
import { byDateThenId } from '../../../domain/games/game-order';
import { winnerOf } from '../../../domain/postseason/game-winner';
import { LOCATION_ROUND_HEADING, roundFromLocation, type LocationRound } from '../../../domain/postseason/round-from-venue';
import type { Game } from '../../../model/game';
import type { LeagueId } from '../../../model/ids';
import type { Team } from '../../../model/team';
import type { LeagueSummary } from '../../../store/season/leagues';
import { tournamentBracketView, type TournamentBracketView } from '../../shared/brackets/outside-tournament-bracket-view';
import { describeGame } from '../../shared/games/describe-game';
import { shootoutWords } from './shootout-words';

type UnbracketedConfig = Extract<LeagueConfig['postseason'], { kind: 'unbracketed-tournament' }>;

export interface UnbracketedDayView {
  dateKey: string;
  /** 'Sat Oct 31' */
  dateLabel: string;
  /** 'Semifinals', 'Final', 'Semifinals and final', or null when no row that day names a round. */
  label: string | null;
  games: Game[];
}

export interface UnbracketedResultsView {
  days: UnbracketedDayView[];
  /** How many of the listed games have a final score. */
  finals: number;
  /** How many are still to be played. */
  toCome: number;
  /** The sentence printed when no game is listed yet; null once one is. */
  empty: string | null;
}

/** Printed when MaxPreps lists no Super Regional game yet (2025's rows were entered the day after). */
export const NO_UNBRACKETED_GAME = 'No Super Regional game is on MaxPreps yet; in 2025 the results were entered the day after.';

const ROUND_ORDER: readonly LocationRound[] = ['first-round', 'quarterfinal', 'semifinal', 'third-place', 'final'];

/** The rounds one day's rows name, in round order, as a heading ('Semifinals and final'); null when none does. */
function dayLabel(games: readonly Game[]): string | null {
  const named = new Set(games.map((g) => roundFromLocation(g.venue.text)));
  const rounds = ROUND_ORDER.filter((r) => named.has(r));
  if (rounds.length === 0) return null;
  const words = rounds.map((r, i) => (i === 0 ? LOCATION_ROUND_HEADING[r] : LOCATION_ROUND_HEADING[r].toLowerCase()));
  return listWords(words);
}

export function buildUnbracketedResults(leagueId: LeagueId, games: readonly Game[]): UnbracketedResultsView {
  const own = games
    .filter((g) => g.postseason?.kind === 'league-postseason' && g.postseason.leagueId === leagueId)
    .sort(byDateThenId);
  const days: UnbracketedDayView[] = [];
  for (const g of own) {
    let day = days.find((d) => d.dateKey === g.dateKey);
    if (!day) {
      day = { dateKey: g.dateKey, dateLabel: shortDate(g.dateKey), label: null, games: [] };
      days.push(day);
    }
    day.games.push(g);
  }
  for (const day of days) day.label = dayLabel(day.games);
  return {
    days,
    finals: own.filter((g) => g.status === 'final').length,
    toCome: own.filter((g) => g.status === 'scheduled').length,
    empty: own.length === 0 ? NO_UNBRACKETED_GAME : null,
  };
}

/**
 * The tournament's result, once its final is played: 'Pleasant Valley won the Super Regional, beating Chico on 1 v 1s
 * after a 0–0 tie in the final on Sat Oct 31.' The final is the one game whose own row names it (`roundFromLocation`:
 * MaxPreps' 2026 row says "Super regional championship"), with a final score and a winner; anything else (no such row,
 * two of them, no clean W/L pair, a result conflict) gives null, and the page names no champion. `shootout` is the
 * section's (SectionConfig.shootout: '1 v 1s', verified, for the Northern Section); null takes the generic words.
 */
export function unbracketedChampion(
  name: string,
  leagueId: LeagueId,
  games: readonly Game[],
  shootout: { words: string; inference: ShootoutInference } | null,
): string | null {
  const finals = games.filter(
    (g) =>
      g.postseason?.kind === 'league-postseason' &&
      g.postseason.leagueId === leagueId &&
      roundFromLocation(g.venue.text) === 'final' &&
      g.status === 'final',
  );
  if (finals.length !== 1) return null;
  const g = finals[0];
  // Only a clean W/L pair names a champion: a flagged result conflict, W/W or a missing flag names none.
  if (g.provenance.resultConflict) return null;
  const [winner, loser] =
    g.home.result === 'W' && g.away.result === 'L'
      ? [g.home, g.away]
      : g.away.result === 'W' && g.home.result === 'L'
        ? [g.away, g.home]
        : [null, null];
  if (!winner || !loser || winner.score === null || loser.score === null) return null;
  const score = `${winner.score}\u2013${loser.score}`;
  const how =
    g.decider === 'SO'
      ? `${shootoutPhrases(shootout?.words ?? 'a shootout', shootout?.inference).onPhrase} after a ${score} tie`
      : g.decider === 'OT' || g.decider === '2OT'
        ? `${score} in overtime`
        : score;
  return `${winner.name} won the ${name}, beating ${loser.name} ${how} in the final on ${shortDate(g.dateKey)}.`;
}

/**
 * A team's last result in an event that publishes no bracket, as its page's postseason line: 'AAA/CIF San Francisco City
 * Section playoffs, Fri Oct 30: Washington 3, Lowell 1, final.' The round is said of one game only, the final: the one
 * game of the event's last day (`dates.last`), whose winner won the event. Null for a team with no final in the event's
 * days. No seed and no bracket word (DESIGN §22). Held by tests/site/features/playoffs/unbracketed-finish.test.ts.
 */
export function unbracketedFinish(
  ps: Pick<UnbracketedConfig, 'name' | 'dates'>,
  leagueId: LeagueId,
  games: readonly Game[],
  team: Pick<Team, 'slug' | 'name'>,
): { label: string; sentence: string } | null {
  const own = games
    .filter(
      (g) =>
        g.postseason?.kind === 'league-postseason' &&
        g.postseason.leagueId === leagueId &&
        g.dateKey >= ps.dates.first &&
        g.dateKey <= ps.dates.last,
    )
    .sort(byDateThenId);
  const game = own.filter((g) => g.status === 'final' && (g.home.slug === team.slug || g.away.slug === team.slug)).at(-1);
  if (!game) return null;
  const isFinal = game.dateKey === ps.dates.last && own.filter((g) => g.dateKey === ps.dates.last).length === 1;
  const winner = winnerOf(game);
  const won = winner === team.slug;
  const lost = winner !== null && !won;
  const label = isFinal && won ? `Won the ${ps.name}` : isFinal && lost ? `Runner-up in the ${ps.name}` : `${lost ? 'Lost in' : 'In'} the ${ps.name}`;
  const champion = isFinal && winner !== null ? (game.home.slug === winner ? game.home : game.away).name : null;
  return {
    label,
    sentence:
      `${ps.name}${isFinal ? ' final' : ''}, ${shortDate(game.dateKey)}: ${describeGame(game).sentence}` +
      (champion ? ` ${champion} won the title.` : ''),
  };
}

/** A league whose section publishes no bracket for its postseason (the EAL's Super Regional). */
export interface UnbracketedLeague {
  summary: LeagueSummary;
  ps: UnbracketedConfig;
  /** The result in a sentence, once the game its row calls the final is played. */
  champion: string | null;
  /**
   * The event drawn as a bracket, once config holds the day's game schedule; else null and `results` lists its games.
   */
  bracket: { view: TournamentBracketView; basis: string; source: { label: string; url: string } } | null;
  results: UnbracketedResultsView;
  /** The games' block is drawn: a game is listed, or the event's first day has come and a sentence says none is. */
  showsResults: boolean;
}

/** The league's section of /playoffs, or null for a league of another postseason kind. */
export function unbracketedLeague(summary: LeagueSummary, games: readonly Game[], today: string): UnbracketedLeague | null {
  const ps = getLeague(summary.id).postseason;
  if (ps.kind !== 'unbracketed-tournament') return null;
  const results = buildUnbracketedResults(summary.id, games);
  const own = games.filter((g) => g.postseason?.kind === 'league-postseason' && g.postseason.leagueId === summary.id);
  return {
    summary,
    ps,
    champion: unbracketedChampion(ps.name, summary.id, games, sectionOf(summary.id).shootout),
    bracket: ps.bracket
      ? {
          view: tournamentBracketView(ps.bracket.games, own, today, shootoutWords(summary.id)),
          basis: `Pairings, times and fields from the day’s game schedule (read ${shortDate(ps.bracket.source.retrievedOn)}); results as the sources have them.`,
          source: ps.bracket.source,
        }
      : null,
    results,
    showsResults: results.empty === null || today >= ps.dates.first,
  };
}
