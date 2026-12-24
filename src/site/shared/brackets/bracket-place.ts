/**
 * Where one postseason game stands in its bracket, in words, for its game page (2026-11-03): the round it is ('CCS
 * Division 2 quarterfinal', 'Division II first round'), what comes of it ('The winner plays Willow Glen or Homestead
 * in the semifinal, Wed Nov 11.'; once it is decided, 'Leigh plays …'), and the link to its card
 * (bracket-link.ts). The CCS brackets and the San Diego Section's (src/domain/postseason/sds-bracket.ts) are read; every
 * other postseason game gets its link alone.
 *
 * A CCS game is looked up where /playoffs draws it, so its division, its next round and its champion are its own
 * bracket's: a published bracket (published-brackets-view.ts), else a round robin (round-robin-view.ts), and only then
 * the by-round paths of the games neither holds (bracket-model.ts). Those paths put every division they cannot tell
 * apart in one 'CCS bracket', whose rounds and winner are no one division's.
 *
 * Copy: no seed word (SEED_CLAIM; the San Diego places print as nothing at all here, the CCS ones as a bare "8 v 1"),
 * never "eliminat", and a CCS word only on a CCS game. Reads src/store/season/, like bracket-link.ts.
 */

import { getCcsSeeds } from '../../../store/postseason/ccs-bracket';
import { getGames } from '../../../store/season/games';
import { getPlayoffsOrNull } from '../../../store/season/postseason';
import { getToday } from '../../../store/season/snapshot';
import { shortDate } from '../../../core/dates';
import { winnerOf } from '../../../domain/postseason/game-winner';
import { type LiveBracketSlot } from '../../../domain/postseason/sds-bracket';
import { getSdsBrackets } from '../../../store/season/sds-brackets';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game } from '../../../model/game';
import type { TeamSlug } from '../../../model/ids';
import type { CcsPlayoffs } from '../../../model/postseason';

import { getBracketLink, type BracketLink } from './bracket-link';
import { buildBrackets, isSeedSide, isWinnerOf, type BracketRound, type PairingSide } from './bracket-model';
import { tournamentBracketsView, uncoveredBracketGames, type TournamentTie } from './published-brackets-view';
import { ccsRoundRobins } from './round-robin-view';

export interface BracketPlace {
  /** 'CCS Division 2 quarterfinal · 8 v 1', 'Division II first round'; null when the game's round is not known. */
  round: string | null;
  /** 'The winner plays Willow Glen or Homestead in the semifinal, Wed Nov 11.'; null when there is nothing to say. */
  next: string | null;
  /** The day of the round `next` speaks of ('2026-11-11'); null for the final, or when `next` is null. */
  nextDateKey: string | null;
  /** True when the game is its bracket's final. */
  isFinal: boolean;
  /**
   * Once the bracket's final has a winner, the sentence that says so ('St. Ignatius won CCS Division 1.', 'Bishop's won
   * the Open Division final.'), the same words the final's own `next` prints; null until then. A team page whose
   * team went out earlier ends its line with it, so the line never keeps a past round as still to come.
   */
  decided: string | null;
  link: BracketLink;
}

const nameOf = (slug: TeamSlug | null): string | null => (slug ? (getTeamBySlug(slug)?.name ?? null) : null);

/** 'quarterfinal' from 'Quarterfinals', 'first round' from 'First round', 'final' from 'Final'. */
function singular(roundName: string): string {
  return roundName.replace(/s$/, '').toLowerCase();
}

/** 'Leigh plays X in the semifinal, Wed Nov 11.' or, with no winner to name, 'The winner plays …'. */
function nextSentence(winner: string | null, opponent: string | null, roundWord: string, date: string): string {
  const who = winner ?? 'The winner';
  return opponent
    ? `${who} plays ${opponent} in the ${roundWord}, ${date}.`
    : `${who} goes on to the ${roundWord}, ${date}.`;
}

/** 'Leigh won CCS Division 1.', 'Leigh won the CCS Open Division.': a name that ends in its number takes no article. */
function wonSentence(champion: string, bracketName: string): string {
  return `${champion} won ${/\d$/.test(bracketName) ? bracketName : `the ${bracketName}`}.`;
}

// ---------------------------------------------------------------- CCS

const seedWords = (seeds: BracketLink['seeds'] | null): string =>
  seeds && seeds.away !== null && seeds.home !== null ? ` · ${seeds.away} v ${seeds.home}` : '';

/** The winner's name on a decided card: the registry's full name for a team of ours, else MaxPreps'. */
function cardWinner(tie: TournamentTie | undefined): string | null {
  const line = tie?.lines.find((l) => l.result === 'won');
  return line ? (nameOf(line.slug) ?? line.name) : null;
}

/**
 * The place of a game a published bracket holds (`playoffs.brackets`), read off that division's own tree: the round of
 * its card, the card its winner goes to (`next`), and the winner of the last card. The words come from the drawn cards,
 * which carry a result of ours the page does not have yet, so they agree with /playoffs.
 */
function publishedPlace(game: Game, link: BracketLink, playoffs: CcsPlayoffs): BracketPlace | null {
  const games = getGames();
  const matchups = new Map((playoffs.brackets ?? []).flatMap((b) => b.matchups.map((m) => [m.id, m])));
  for (const bracket of tournamentBracketsView(playoffs.brackets, games, getToday()).brackets) {
    const cards = bracket.rounds.flatMap((round) => round.ties.map((tie) => ({ round, tie })));
    const at = cards.find(({ tie }) => tie.contestId === game.contestId);
    const matchup = at && matchups.get(at.tie.key);
    if (!at || !matchup) continue;
    const label = `${bracket.name} ${singular(at.round.name)}${seedWords(at.tie.gameSeeds)}`;
    const winner = nameOf(winnerOf(game)) ?? cardWinner(at.tie);
    const champion = cardWinner(cards.find(({ tie }) => matchups.get(tie.key)?.next === null)?.tie);
    const decided = champion ? wonSentence(champion, bracket.name) : null;
    if (matchup.next === null) {
      return { round: label, next: winner ? wonSentence(winner, bracket.name) : null, nextDateKey: null, isFinal: true, decided, link };
    }
    const later = matchups.get(matchup.next);
    const target = cards.find(({ tie }) => tie.key === matchup.next);
    if (!later || !target) return { round: label, next: null, nextDateKey: null, isFinal: false, decided, link };
    const fedSide = later.sides.findIndex((s) => s.from === matchup.id);
    const other = fedSide < 0 ? undefined : target.tie.lines[1 - fedSide];
    const opponent = !other || (other.open && other.name === 'TBD') ? null : (nameOf(other.slug) ?? other.name);
    // The later game's own day once it is listed, else the bracket's date for the round.
    const listed = games.find((g) => g.contestId === later.contestId);
    const dateKey = (listed && !listed.isDateTba ? listed.dateKey : later.dateLocal?.slice(0, 10)) ?? later.roundDate;
    return {
      round: label,
      next: nextSentence(winner, opponent, singular(target.round.name), shortDate(dateKey)),
      nextDateKey: dateKey,
      isFinal: false,
      decided,
      link,
    };
  }
  return null;
}

/**
 * The place of a game of a division played as a round robin (basketball's Open Division). A pool game says nothing of
 * what its winner plays next, since the pool's table decides that.
 */
function roundRobinPlace(game: Game, link: BracketLink, playoffs: CcsPlayoffs): BracketPlace | null {
  for (const view of ccsRoundRobins(playoffs.games, playoffs.bracketUrl)) {
    const isFinal = view.final?.key === game.contestId;
    if (!isFinal && !view.pools.some((pool) => pool.games.some((g) => g.key === game.contestId))) continue;
    const decided = view.final?.champion ? wonSentence(view.final.champion.name, view.name) : null;
    return {
      round: `${view.name} ${isFinal ? 'final' : 'round robin'}`,
      next: isFinal ? decided : null,
      nextDateKey: null,
      isFinal,
      decided,
      link,
    };
  }
  return null;
}

/** The words for the side of a later CCS card that is not this game's: 'Leigh', 'Willow Glen or Homestead'. */
function ccsSideWords(side: PairingSide): string | null {
  if (isSeedSide(side)) return side.name;
  if (isWinnerOf(side)) return `${side.winnerOf[0].name} or ${side.winnerOf[1].name}`;
  return null;
}

function ccsPlace(game: Game, link: BracketLink): BracketPlace | null {
  // A build with no CCS block (the VAL) has no CCS bracket to place a game in.
  const playoffs = getPlayoffsOrNull();
  if (playoffs === null) return null;
  return publishedPlace(game, link, playoffs) ?? roundRobinPlace(game, link, playoffs) ?? pathPlace(game, link, playoffs);
}

/** The place of a game in no published bracket: field hockey's, whose seeds are the owner file's, and any division not read. */
function pathPlace(game: Game, link: BracketLink, playoffs: CcsPlayoffs): BracketPlace | null {
  for (const path of buildBrackets({ ...playoffs, games: uncoveredBracketGames(playoffs) }, getCcsSeeds())) {
    const r = path.rounds.findIndex((round) => round.cards.some((c) => c.kind === 'game' && c.game.contestId === game.contestId));
    if (r < 0) continue;
    const round = path.rounds[r];
    const card = round.cards.find((c) => c.kind === 'game' && c.game.contestId === game.contestId);
    const seeds = card?.kind === 'game' ? seedWords(card.seeds) : '';
    const label = round.key === 'other' ? path.name : `${path.name} ${singular(round.name)}${seeds}`;
    // Score first, then a lone W (src/domain/postseason/game-winner.ts winnerOf), so the words agree with the side the
    // bracket advances.
    const winner = winnerOf(game);
    const later: BracketRound | undefined = path.rounds[r + 1];
    // The division's final, once it has a winner: the line of a team that went out earlier ends with it. A path with
    // several finals is several divisions the feeds do not tell apart, and has no one winner.
    const lastRound = path.rounds.at(-1);
    const finals = lastRound?.key === 'finals' ? lastRound.cards.flatMap((c) => (c.kind === 'game' ? [c.game] : [])) : [];
    const champion = finals.length === 1 ? nameOf(winnerOf(finals[0])) : null;
    const decided = champion ? wonSentence(champion, path.name) : null;
    if (!later) {
      // Only the final names a division winner: without the seed file a bracket has only the rounds MaxPreps lists,
      // so a quarterfinal can be the last round drawn for a day or two.
      const final = round.key === 'finals';
      return { round: label, next: final ? decided : null, nextDateKey: null, isFinal: final, decided, link };
    }
    // A decided game's winner alone goes on; before a result, either side may.
    const teams = new Set((winner ? [winner] : [game.home.slug, game.away.slug]).filter((s): s is TeamSlug => s !== null));
    let opponent: string | null = null;
    for (const c of later.cards) {
      if (c.kind === 'game') {
        const sides = [c.game.home.slug, c.game.away.slug];
        const mine = sides.findIndex((s) => s !== null && teams.has(s));
        if (mine >= 0) opponent = nameOf(sides[1 - mine]);
        if (mine >= 0) break;
        continue;
      }
      const holds = (side: PairingSide) =>
        (isSeedSide(side) && side.slug !== null && teams.has(side.slug)) ||
        (isWinnerOf(side) && side.winnerOf.some((s) => s.slug !== null && teams.has(s.slug)));
      if (holds(c.top)) { opponent = ccsSideWords(c.bottom); break; }
      if (holds(c.bottom)) { opponent = ccsSideWords(c.top); break; }
    }
    return {
      round: label,
      next: nextSentence(nameOf(winner), opponent, singular(later.name), later.dateLabel),
      nextDateKey: later.dateKey,
      isFinal: false,
      decided,
      link,
    };
  }
  return null;
}

// ---------------------------------------------------------------- San Diego Section

/** 'Mt. Carmel', 'the winner of Poway v Canyon Crest', 'the winner of 1 v 8/9'; null for an unknown place. */
function sdsSideWords(slot: LiveBracketSlot): string | null {
  if (!('tbd' in slot)) return nameOf(slot.slug);
  if (slot.text === 'TBD') return null;
  if (!/^Winner\b/.test(slot.text)) return `the winner of ${slot.text.replace(' or ', ' v ')}`;
  return `the ${slot.text.charAt(0).toLowerCase()}${slot.text.slice(1)}`;
}

function sdsPlace(game: Game, link: BracketLink): BracketPlace | null {
  for (const division of getSdsBrackets() ?? []) {
    const cards = division.rounds.flatMap((round) => round.cards.map((card) => ({ round, card })));
    const at = cards.find(({ card }) => card.game?.contestId === game.contestId);
    if (!at) continue;
    const label = `${division.label} ${singular(at.round.name)}`;
    const winner = winnerOf(game);
    // The division's final (the one card that feeds no other), once it has a winner.
    const finalCard = cards.find(({ card }) => !card.next)?.card;
    const championSlot = finalCard?.winner ? finalCard[finalCard.winner] : null;
    const champion = championSlot && !('tbd' in championSlot) ? championSlot.slug : null;
    const decided = champion ? `${nameOf(champion)} won the ${division.label} final.` : null;
    if (!at.card.next) {
      return { round: label, next: winner ? `${nameOf(winner)} won the ${division.label} final.` : null, nextDateKey: null, isFinal: true, decided, link };
    }
    const target = cards.find(({ card }) => card.id === at.card.next?.id);
    if (!target) return { round: label, next: null, nextDateKey: null, isFinal: false, decided, link };
    const other = at.card.next.side === 'top' ? target.card.bottom : target.card.top;
    // A later round's game already listed gives the day; else the round's own date.
    return {
      round: label,
      next: nextSentence(nameOf(winner), sdsSideWords(other), singular(target.round.name), shortDate(target.card.dateKey)),
      nextDateKey: target.card.dateKey,
      isFinal: false,
      decided,
      link,
    };
  }
  return null;
}

/** The game's place in its bracket, or null for a game that is no postseason game. */
export function getBracketPlace(game: Game): BracketPlace | null {
  const link = getBracketLink(game);
  if (!link) return null;
  const kind = game.postseason?.kind;
  const place = kind === 'ccs' ? ccsPlace(game, link) : kind === 'section-playoffs' ? sdsPlace(game, link) : null;
  return place ?? { round: null, next: null, nextDateKey: null, isFinal: false, decided: null, link };
}
