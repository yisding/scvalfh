/**
 * The games no feed lists. A fixture of the corrections ledger (../corrections/ledger.ts LEDGER_VIEW.listed) becomes a
 * game with its citation, the ledger's date, host and result, and the league fixture it is when it is one. The feed
 * wins: a listed game is left out as soon as a source has it.
 */

import { findDivision } from '../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../catalog/teams/teams';
import { datesAtLocal, localDateKey } from '../../core/dates';
import type { AddedGame, Game, GameSide, OfficialFixture, OfficialStamp } from '../../model/game';
import type { Team } from '../../model/team';
import { LEDGER_VIEW, officialFixtureParts } from '../corrections/ledger';
import { classifyGames } from '../games/classify';
import { officialContestId } from '../games/game-id';
import { byDateThenId } from '../games/game-order';
import { outcomeOf } from './adjudicate';
import { overtimeDecider } from './result-correction';

/** The official stamp of a listed game that is a league fixture (`AddedGame.official`), or null for any other. */
function listedStamp(a: AddedGame): OfficialStamp | null {
  const parts = a.official === undefined ? null : officialFixtureParts(a.official);
  const division = parts ? findDivision(parts.division) : undefined;
  if (!parts || !division || division.official.mode === 'none') return null;
  return {
    scheduledDate: parts.dateKey,
    division: division.id,
    source: division.official.source,
    fixtureId: a.official as string,
    pass: a.dateKey !== parts.dateKey ? 'rescheduled' : a.home === parts.home ? 'same-date' : 'same-date-swapped',
    ...(a.jv ? { jv: a.jv } : {}),
  };
}

/**
 * The game a fixture no feed lists is (src/domain/corrections/ledger.ts LEDGER_VIEW.listed): contest id
 * `official:<date>-<away>-at-<home>`, the source's date, start, host and result, classified like any other game
 * (src/domain/games/classify.ts), with the citation in `provenance.resultCorrection` so the game page prints it. One
 * that is a league fixture carries that fixture's stamp, which is what counts it where the league's schedule decides
 * (the PCAL). null when a school is outside the registry.
 */
export function addedGame(a: AddedGame, fetchedAt: string): Game | null {
  const home = getTeamBySlug(a.home);
  const away = getTeamBySlug(a.away);
  if (!home || !away) return null;
  const scored = a.goals !== null && a.home in a.goals && a.away in a.goals;
  const stamp = listedStamp(a);
  const h = scored ? (a.goals as Record<string, number>)[a.home] : null;
  const w = scored ? (a.goals as Record<string, number>)[a.away] : null;
  const forfeit = a.forfeitBy !== null;
  // With no score, the side the source says won is marked W and the other L: the bracket reads who advanced,
  // while no record counts a game that has no score.
  const side = (team: Team, own: number | null, other: number | null): GameSide => ({
    teamId: team.id, slug: team.slug, name: team.name, score: own,
    result: own !== null && other !== null ? outcomeOf(own, other) : a.winner ? (a.winner === team.slug ? 'W' : 'L') : null,
  });
  const base: Game = {
    contestId: officialContestId(a.dateKey, away.slug, home.slug),
    ...datesAtLocal(a.dateKey, a.time),
    isDateTba: false,
    home: side(home, h, w),
    away: side(away, w, h),
    site: a.neutral ? 'neutral' : 'home',
    // Unscored: still to play before its day, played with no score published after it. Never 0-0.
    status: scored ? 'final' : a.dateKey < localDateKey(fetchedAt) ? 'score-pending' : 'scheduled',
    isLeague: home.division === away.division && !a.nonLeague,
    leagueDivision: home.division === away.division ? home.division : null,
    contestTypes: { home: null, away: null },
    countsFor: null,
    postseason: null,
    otPeriods: scored ? a.otPeriods : 0,
    isOt: scored && a.otPeriods > 0,
    isForfeit: scored && forfeit,
    forfeitBy: scored && forfeit ? (a.forfeitBy === a.home ? 'home' : 'away') : null,
    decider: !scored ? null : forfeit ? 'FORFEIT' : overtimeDecider(a.otPeriods),
    shootout: null,
    ...(stamp ? { official: stamp } : {}),
    venue: { text: a.note ?? null, ...(a.venue ? { name: a.venue } : {}) },
    urls: { maxpreps: null, nfhsStream: null, goFan: null },
    provenance: {
      scores: a.from,
      schedule: a.from,
      fetchedAt,
      ...(scored ? { resultCorrection: { maxpreps: null, source: a.source, url: a.url, ...(a.certainty ? { certainty: a.certainty } : {}) } } : {}),
    },
  };
  return classifyGames([base])[0];
}

/**
 * The fixtures of the ledger that no feed lists, as games to add to `games`: one is left out while a feed game of the
 * same two schools on the same date exists (the feed has it after all), a game already carries the league fixture it
 * is, or its id is already there, and none is added to a file stamped before its day (or, for a game reported before it
 * was played, before `reportedOn`) or without both schools' games. In the ledger's order.
 */
export function decideAddedGames(
  games: readonly Game[],
  fetchedAt: string,
  added: readonly AddedGame[] = LEDGER_VIEW.listed,
): Game[] {
  const ids = new Set(games.map((g) => g.contestId));
  const pairOn = new Set(games.map((g) => `${g.dateKey}|${[g.home.slug, g.away.slug].sort().join('~')}`));
  const stamped = new Set(games.flatMap((g) => (g.official ? [g.official.fixtureId] : [])));
  const more: Game[] = [];
  // Only into a file that could hold the game: one stamped on or after its day (an earlier capture never saw it),
  // or on or after the day a game still to be played was reported (`reportedOn`), whose games include both schools
  // (a run restricted to other leagues carries neither's schedule).
  const today = localDateKey(fetchedAt);
  const slugs = new Set(games.flatMap((g) => [g.home.slug, g.away.slug]));
  for (const a of added) {
    if ((a.reportedOn ?? a.dateKey) > today || !slugs.has(a.home) || !slugs.has(a.away)) continue;
    const g = addedGame(a, fetchedAt);
    if (g?.official && stamped.has(g.official.fixtureId)) continue;
    if (!g || ids.has(g.contestId) || pairOn.has(`${a.dateKey}|${[a.home, a.away].sort().join('~')}`)) continue;
    ids.add(g.contestId);
    more.push(g);
  }
  return more;
}

/**
 * The league fixtures of `unmatched` that no game of `games` is: a listed game that names its fixture is that fixture.
 */
export function stillUnmatched(games: readonly Game[], unmatched: readonly OfficialFixture[]): OfficialFixture[] {
  const stamped = new Set(games.flatMap((g) => (g.official ? [g.official.fixtureId] : [])));
  return unmatched.filter((f) => !stamped.has(f.id));
}

/** `games` with decideAddedGames' games, sorted by date then id; the same array when nothing is added. */
export function withAddedGames(
  games: readonly Game[],
  fetchedAt: string,
  added: readonly AddedGame[] = LEDGER_VIEW.listed,
): Game[] {
  const more = decideAddedGames(games, fetchedAt, added);
  return more.length > 0 ? [...games, ...more].sort(byDateThenId) : (games as Game[]);
}
