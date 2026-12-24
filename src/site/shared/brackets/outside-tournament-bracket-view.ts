/**
 * An event's bracket from its game schedule (the 'unbracketed-tournament' kind's `bracket`,
 * src/catalog/leagues/config/shape.ts: the EAL's Super Regional), joined to the games the site holds and shaped for the
 * shared drawer (bracket-division-view.ts BracketDivisionView → BracketView.tsx → Bracket.tsx), as the San Diego
 * Section's brackets are (sds-bracket-view.ts). Pure: the page hands the league's games down.
 *
 * Each bracket game's sides are resolved in playing order (a team, or the winner or loser of an earlier game), then
 * joined to the one listed game between those two teams on its day. The winner is the game's (the higher score, or the
 * marked side of a level final), or, for a game listed with no score, the side its source says won (the W and L a
 * listing in the fixture ledger, src/domain/corrections/, carries). So a card can show who went through with no score,
 * and the next round still fills in; a card whose winner no source names stays open, and what depends on it reads
 * "Winner of …". The tree is the first round, the semifinals and the final; the third- and fifth-place games are
 * returned apart (`placement`), since they hang off no line of it. No seed is printed.
 */

import { EN_DASH } from '../../../core/words';
import { leagueClock, leagueClockPT, shortDate } from '../../../core/dates';
import { renderScore } from '../../../domain/games/score';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { gameHref } from '../../../domain/games/game-id';
import type { TournamentBracketGame, TournamentBracketSide } from '../../../catalog/leagues/config/shape';
import { winningSide } from '../../../domain/postseason/game-winner';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game } from '../../../model/game';
import { capitalized } from '../../words/capitalized';

import {
  isTbdSide,
  type BracketCardView,
  type BracketDivisionView,
  type BracketRoundView,
  type BracketSideView,
} from './bracket-division-view';

export interface TournamentBracketView {
  /**
   * The tree's rounds. The third- and fifth-place games hang off no line of it, so they are the last round's
   * `extra` (third place first), drawn under the final and shown with it.
   */
  division: BracketDivisionView;
}

interface Resolved {
  spec: TournamentBracketGame;
  home: string | null;
  away: string | null;
  game: Game | null;
  winner: string | null;
  loser: string | null;
}

const ROUND_NAME: Readonly<Record<TournamentBracketGame['round'], string>> = {
  'first-round': 'First round',
  semifinal: 'Semifinals',
  final: 'Final',
  'third-place': 'Third place',
  'fifth-place': 'Fifth place',
};

/** Who won a listed game: its result, or the side its source marks the winner of a game with no score. */
function winnerSlugOf(game: Game): string | null {
  const side = winningSide(game);
  return side ? game[side].slug : null;
}

function resolve(specs: readonly TournamentBracketGame[], games: readonly Game[]): Map<string, Resolved> {
  const out = new Map<string, Resolved>();
  const used = new Set<string>();
  const slugOf = (side: TournamentBracketSide): string | null => {
    if ('team' in side) return side.team;
    const from = out.get('winnerOf' in side ? side.winnerOf : side.loserOf);
    return from ? ('winnerOf' in side ? from.winner : from.loser) : null;
  };
  for (const spec of specs) {
    const home = slugOf(spec.home);
    const away = slugOf(spec.away);
    const game =
      home && away
        ? (games.find(
            (g) => g.dateKey === spec.date && !used.has(g.contestId) && [g.home.slug, g.away.slug].includes(home) && [g.home.slug, g.away.slug].includes(away),
          ) ?? null)
        : null;
    if (game) used.add(game.contestId);
    const winner = game ? winnerSlugOf(game) : null;
    out.set(spec.id, { spec, home, away, game, winner, loser: winner === null ? null : winner === home ? away : home });
  }
  return out;
}

/** 'Chico', or 'the winner of Chico v Corning' while the earlier game has no known winner. */
function sideView(side: TournamentBracketSide, slug: string | null, resolved: ReadonlyMap<string, Resolved>): BracketSideView {
  const team = slug ? getTeamBySlug(slug) : undefined;
  if (team) return { seed: null, slug: team.slug, name: team.name };
  if ('team' in side) return { tbd: side.team };
  const from = resolved.get('winnerOf' in side ? side.winnerOf : side.loserOf);
  const name = (s: string | null) => (s ? (getTeamBySlug(s)?.shortName ?? s) : 'TBD');
  const pair = from ? `${name(from.home)} v ${name(from.away)}` : 'an earlier game';
  return { tbd: `${'winnerOf' in side ? 'Winner' : 'Loser'} of ${pair}` };
}

const sideWords = (side: BracketSideView): string => (isTbdSide(side) ? `the ${side.tbd.charAt(0).toLowerCase()}${side.tbd.slice(1)}` : side.name);

function cardOf(r: Resolved, resolved: ReadonlyMap<string, Resolved>, today: string, words: string, roundDate: string): BracketCardView {
  const top = sideView(r.spec.home, r.home, resolved);
  const bottom = sideView(r.spec.away, r.away, resolved);
  const view = r.game ? renderScore(r.game) : null;
  const score: readonly [number, number] | null =
    r.game && view?.kind === 'final' ? (r.game.home.slug === r.home ? [view.home, view.away] : [view.away, view.home]) : null;
  const winner = r.winner === null ? null : r.winner === r.home ? 'top' : 'bottom';
  const status: BracketCardView['status'] =
    winner !== null || r.game?.status === 'final' ? 'final' : r.game?.status === 'score-pending' || r.spec.date < today ? 'unreported' : 'scheduled';
  const when = `${shortDate(r.spec.date)} · ${leagueClockPT(r.spec.time)}`;
  const at = `At ${r.spec.venue}`;
  const a = capitalized(sideWords(top));
  const b = sideWords(bottom);
  const notes: string[] = [];
  let sentence: string;
  if (status === 'final') {
    const [w, l] = winner === 'bottom' ? [bottom, top] : [top, bottom];
    const W = capitalized(sideWords(w));
    const decider = r.game?.decider ?? null;
    const tally = r.game?.shootout ? `${Math.max(r.game.shootout.home, r.game.shootout.away)}${EN_DASH}${Math.min(r.game.shootout.home, r.game.shootout.away)}` : null;
    const { onPhrase } = shootoutPhrases(words);
    if (score === null && winner === null) {
      // Final with neither a score nor a winner marked: nothing says who won.
      notes.push('No result posted');
      sentence = `${a} played ${b}; no result was posted.`;
    } else if (score === null) {
      notes.push('No score posted');
      sentence = `${W} beat ${sideWords(l)}; no score was posted.`;
    } else if (winner === null) {
      sentence = `${a} and ${b} drew ${score[0]}${EN_DASH}${score[1]}.`;
    } else {
      const [wg, lg] = winner === 'top' ? score : [score[1], score[0]];
      const s = `${wg}${EN_DASH}${lg}`;
      if (decider === 'SO') {
        const ot = r.game && r.game.otPeriods >= 2 ? ' after double overtime' : r.game && r.game.otPeriods === 1 ? ' after overtime' : '';
        notes.push(`${capitalized(onPhrase.replace(/^(on|in) /, ''))}${tally ? ` ${tally}` : ''}${ot ? `, ${ot.trim().replace(/^after /, '')}` : ''}`);
        sentence = `${W} and ${sideWords(l)} drew ${s}${ot}; ${isTbdSide(w) ? W : w.name} won ${onPhrase}${tally ? `, ${tally}` : ''}.`;
      } else if (decider === 'OT' || decider === '2OT') {
        notes.push(decider === '2OT' ? 'Double overtime' : 'Overtime');
        sentence = `${W} beat ${sideWords(l)} ${s} in ${decider === '2OT' ? 'double overtime' : 'overtime'}.`;
      } else {
        sentence = `${W} beat ${sideWords(l)} ${s}.`;
      }
    }
    // The round's heading carries its day; a game played on another says which.
    if (r.spec.date !== roundDate) notes.push(`Played ${shortDate(r.spec.date)}`);
    notes.push(at);
    sentence += ` ${at}.`;
  } else if (status === 'unreported') {
    notes.push(leagueClock(r.spec.time), at, 'No result posted');
    sentence = `${a} and ${b} were to play ${shortDate(r.spec.date)} at ${r.spec.venue}; no result is posted.`;
  } else {
    notes.push(when, at);
    sentence = `${a} plays ${b}, ${shortDate(r.spec.date)}, ${leagueClockPT(r.spec.time)}, at ${r.spec.venue}.`;
  }
  return {
    key: r.spec.id,
    top,
    bottom,
    winner,
    score,
    status,
    time: status === 'scheduled' ? when : null,
    clock: status === 'scheduled' ? leagueClock(r.spec.time) : null,
    site: r.spec.venue,
    href: r.game ? gameHref(r.game) : null,
    sentence: [sentence],
    note: notes.join(' · '),
  };
}

/**
 * The bracket of `specs` over the league's postseason `games`. `words` is the section's tiebreak ('1 v 1s' for the
 * Northern Section), for a final settled by one; `today` is getToday().
 */
export function tournamentBracketView(
  specs: readonly TournamentBracketGame[],
  games: readonly Game[],
  today: string,
  words: string,
): TournamentBracketView {
  const resolved = resolve(specs, games);
  const all = [...resolved.values()];
  const tree: TournamentBracketGame['round'][] = ['first-round', 'semifinal', 'final'];
  const rounds: BracketRoundView[] = tree.flatMap((round, index): BracketRoundView[] => {
      const here = all.filter((r) => r.spec.round === round);
      if (here.length === 0) return [];
      // The teams that come in a round later: named on the next round's cards and on none of this one's.
      const playing = new Set(here.flatMap((r) => [r.home, r.away]));
      const next = all.filter((r) => r.spec.round === tree[index + 1]);
      const byes = next
        .flatMap((r) => [r.spec.home, r.spec.away])
        .flatMap((s) => ('team' in s && !playing.has(s.team) ? [getTeamBySlug(s.team)?.name ?? s.team] : []));
      // The round's day is the day most of its games are on (the earliest of a tie).
      const dates = here.map((r) => r.spec.date).sort();
      const date = dates.reduce((best, d) => (dates.filter((x) => x === d).length > dates.filter((x) => x === best).length ? d : best), dates[0]);
      return [{
        key: round,
        name: ROUND_NAME[round],
        dateLabel: shortDate(date),
        cards: here.map((r) => cardOf(r, resolved, today, words, date)),
        byes: byes.length > 0 ? byes.join(', ') : null,
      }];
    });
  // The placement games, third place first, under the last round of the tree.
  const order: TournamentBracketGame['round'][] = ['third-place', 'fifth-place'];
  const last = rounds[rounds.length - 1];
  const lastDate = all.filter((r) => r.spec.round === last?.key).map((r) => r.spec.date).sort()[0];
  const extra = order.flatMap((round) => {
    const here = all.filter((r) => r.spec.round === round);
    return here.length > 0 ? [{ name: ROUND_NAME[round], cards: here.map((r) => cardOf(r, resolved, today, words, lastDate ?? r.spec.date)) }] : [];
  });
  if (last && extra.length > 0) last.extra = extra;
  return { division: { rounds } };
}

/**
 * Where one team finished in an event drawn from its schedule (the EAL's Super Regional, the Tournament of Champions),
 * read off the same resolved games as its bracket: its latest game with a known winner, by playing order. Null while
 * the team has played no such game. A team page's postseason line reads it
 * (src/site/features/playoffs/team-postseason-line.ts), so the line follows the results on every data refresh with no
 * copy to edit by hand.
 */
export interface EventFinish {
  round: TournamentBracketGame['round'];
  won: boolean;
  opponent: string;
  game: Game | null;
  date: string;
}

export function eventFinish(specs: readonly TournamentBracketGame[], games: readonly Game[], slug: string): EventFinish | null {
  const resolved = [...resolve(specs, games).values()];
  const mine = resolved.filter((r) => r.winner !== null && (r.home === slug || r.away === slug));
  const last = mine.at(-1);
  if (!last) return null;
  const opponent = (last.home === slug ? last.away : last.home) ?? '';
  return { round: last.spec.round, won: last.winner === slug, opponent, game: last.game, date: last.spec.date };
}

const FINISH_ROUND: Readonly<Record<TournamentBracketGame['round'], string>> = {
  'first-round': 'first round',
  semifinal: 'semifinal',
  final: 'final',
  'third-place': 'third-place game',
  'fifth-place': 'fifth-place game',
};

/**
 * The finish in words: a label ('Won the Super Regional', 'Runner-up in the Tournament of Champions', 'Third in the
 * Super Regional', 'Lost in the first round') and one sentence about the deciding game ('Harvard-Westlake beat
 * Huntington Beach 4–0 in the Tournament of Champions final on Thu Oct 29.'). `words` is the section's tiebreak
 * ('1 v 1s' for the Northern Section), for a game a shootout settled. No seed word and never "eliminat…".
 */
export function eventFinishCopy(finish: EventFinish, slug: string, eventName: string, words: string): { label: string; sentence: string } {
  const team = getTeamBySlug(slug)?.name ?? slug;
  const opp = getTeamBySlug(finish.opponent)?.name ?? finish.opponent;
  const { round, won } = finish;
  const label =
    round === 'final' ? (won ? `Won the ${eventName}` : `Runner-up in the ${eventName}`)
    : round === 'third-place' ? `${won ? 'Third' : 'Fourth'} in the ${eventName}`
    : round === 'fifth-place' ? `${won ? 'Fifth' : 'Sixth'} in the ${eventName}`
    : won ? `In the ${eventName}` : `Lost in the ${eventName} ${FINISH_ROUND[round]}`;
  const where = `in the ${eventName} ${FINISH_ROUND[round]} on ${shortDate(finish.date)}`;
  const g = finish.game;
  const view = g ? renderScore(g) : null;
  if (!g || view?.kind !== 'final') {
    // A winner a source names with no score published.
    return { label, sentence: `${won ? `${team} beat ${opp}` : `${team} lost to ${opp}`} ${where}; no score was posted.` };
  }
  const mineHome = g.home.slug === slug;
  const [us, them] = mineHome ? [view.home, view.away] : [view.away, view.home];
  if (g.decider === 'SO') {
    const tally = g.shootout ? `, ${Math.max(g.shootout.home, g.shootout.away)}${EN_DASH}${Math.min(g.shootout.home, g.shootout.away)}` : '';
    const { onPhrase } = shootoutPhrases(words);
    return { label, sentence: `${team} and ${opp} drew ${us}${EN_DASH}${them} ${where}; ${won ? team : opp} won ${onPhrase}${tally}.` };
  }
  const ot = g.decider === '2OT' ? ' in double overtime' : g.decider === 'OT' ? ' in overtime' : '';
  return {
    label,
    sentence: won
      ? `${team} beat ${opp} ${us}${EN_DASH}${them}${ot} ${where}.`
      : `${team} lost to ${opp} ${them}${EN_DASH}${us}${ot} ${where}.`,
  };
}
