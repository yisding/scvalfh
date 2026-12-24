/** One archived game as a line of text: the winner first, the score, and what else there is to say (DESIGN §74.2). */
import { EN_DASH } from '../../../../core/words';
import { shortDate } from '../../../../core/dates';
import type { PastGame } from '../../../../domain/tournaments/past-results-schema';
import { isForfeit, isLevel } from './team-results';

/** A team's name as every archived page prints it: linked to its club's page where it has a club (DESIGN §74.1). */
export interface TeamNameModel {
  name: string;
  href: string | null;
  /** A California club's team: bold in a table and a list of teams, where no result is what bold says. */
  california: boolean;
}

export interface ResultLineModel {
  key: string;
  /** What the game was ('Semifinal', '5th-place game'), where the heading over it does not say. */
  label: string | null;
  /** The winner first, once there is one. */
  sides: [TeamNameModel, TeamNameModel];
  /** The first side won. */
  decided: boolean;
  /** '3–1'; null for a game with no score (a forfeit, or one to come). */
  score: string | null;
  /** 'Won on a shoot-out', 'Level, won the tie-break', 'Level, no winner posted', 'Forfeit', 'No score posted'. */
  how: string | null;
  /** 'Fri Jun 26, 2:30 PM · Field 4'. */
  where: string | null;
}

/** '14:30' → '2:30 PM'. */
export function clockWords(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h! % 12 === 0 ? 12 : h! % 12}:${String(m).padStart(2, '0')} ${h! < 12 ? 'AM' : 'PM'}`;
}

export function whenWords(g: Pick<PastGame, 'date' | 'time'>): string | null {
  return [g.date ? shortDate(g.date) : null, g.time ? clockWords(g.time) : null].filter(Boolean).join(', ') || null;
}

/**
 * What settled a level game: a shoot-out where the source names its winner; a tie-break it does not describe where the
 * winner is worked out from who played on; nothing the source posts. Null for a pool game, which is a tie, and for a
 * game that was not level.
 */
export function tieBreakOf(g: Pick<PastGame, 'score' | 'winner'>, winner: 0 | 1 | null, knockout: boolean): 'shoot-out' | 'tie-break' | 'not-posted' | null {
  if (!isLevel(g)) return null;
  if (g.winner !== null) return 'shoot-out';
  return !knockout ? null : winner === null ? 'not-posted' : 'tie-break';
}

const TIE_BREAK_WORDS = { 'shoot-out': 'Won on a shoot-out', 'tie-break': 'Level, won the tie-break', 'not-posted': 'Level, no winner posted' } as const;

/** A game whose source gives neither a score nor a winner. */
export const isUnposted = (g: Pick<PastGame, 'score' | 'winner' | 'label'>) => g.score === null && g.winner === null && !isForfeit(g);

/** How a game was settled other than by its score, as a line beside it: a forfeit, or a level game's tie-break. */
export function settledWords(g: PastGame, winner: 0 | 1 | null, knockout: boolean): string | null {
  if (isForfeit(g)) return 'Forfeit';
  const by = tieBreakOf(g, winner, knockout);
  return by && TIE_BREAK_WORDS[by];
}

/**
 * The venue every field of these games opens with ('Virginia Beach Regional Training Center - '), which the edition's
 * page names once; '' where the fields are at several places, or are printed without one.
 */
export function sharedVenue(games: ReadonlyArray<Pick<PastGame, 'field'>>): string {
  const heads = new Set(games.flatMap((g) => (g.field ? [/^(.+? - )(?=\S)/.exec(g.field)?.[1] ?? ''] : [])));
  return heads.size === 1 ? [...heads][0]! : '';
}

export interface ResultLineInput {
  key: string;
  label: string | null;
  game: PastGame;
  winner: 0 | 1 | null;
  /** The words every field here opens with (sharedVenue), left off. */
  venue: string;
  /** A knockout game: a level one still had a winner. */
  knockout: boolean;
  /** It was played, or was due to be, before its file was read. */
  past: boolean;
  /** The day is in the heading over the line. */
  underDay?: boolean;
  name: (side: 0 | 1) => TeamNameModel;
}

export function resultLine({ key, label, game, winner, knockout, past, underDay = false, venue, name }: ResultLineInput): ResultLineModel {
  const first: 0 | 1 = winner === 1 ? 1 : 0;
  const second: 0 | 1 = first === 0 ? 1 : 0;
  return {
    key,
    label,
    sides: [name(first), name(second)],
    decided: winner !== null,
    score: game.score ? `${game.score[first]}${EN_DASH}${game.score[second]}` : null,
    how: settledWords(game, winner, knockout) ?? (past && isUnposted(game) ? 'No score posted' : null),
    where: [underDay ? game.time && clockWords(game.time) : whenWords(game), game.field?.slice(venue.length)].filter(Boolean).join(' · ') || null,
  };
}
