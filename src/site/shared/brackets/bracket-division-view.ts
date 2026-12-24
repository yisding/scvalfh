/**
 * The shared bracket model (plan final-08, 2026-10-30): a division as rounds of cards, which BracketView.tsx turns
 * into the one drawer's rounds (Bracket.tsx). Every bracket that is not the CCS's own maps into it: the San Diego
 * Section's live brackets (sds-bracket-view.ts), an event's bracket (outside-tournament-bracket-view.ts) and the 2025
 * archive (src/site/features/history/bracket-view.ts historyBracketView). It lives here, with the drawer, so the archive
 * depends on /playoffs' components and never the other way round.
 */

/**
 * One side of a card: a placed team with its number in the bracket (a bare numeral: the San Diego copy never
 * says "seed", scripts/checks/lib/copy/league-claims.ts SEED_CLAIM; null in a bracket with no seeds, the Tournament of Champions,
 * whose lines then print none), or a place still to be decided, in words ("Winner of 8 v 9").
 * `name` is the full name the screen-reader sentence uses; the drawn line prints the registry's short name.
 */
export type BracketSideView = { seed: number | null; slug: string; name: string } | { tbd: string };

export const isTbdSide = (side: BracketSideView): side is { tbd: string } => 'tbd' in side;

export interface BracketCardView {
  /** Unique in its round (a React key, never printed). */
  key: string;
  top: BracketSideView;
  bottom: BracketSideView;
  /** The side that went through, drawn 600 weight with the 2px rule; null until a result says. */
  winner: 'top' | 'bottom' | null;
  /** Goals, top then bottom; null when no score is posted (a decided card then prints "score not posted"). */
  score: readonly [number, number] | null;
  /**
   * 'final': decided (a result, or a later game that shows who came through), so each line prints its goals
   * or the missing-score dash; 'scheduled': still to come; 'unreported': its day is past (or MaxPreps marks
   * the score pending) and no result is posted yet. Only a final card prints a score column.
   */
  status: 'final' | 'scheduled' | 'unreported';
  /** A scheduled card's day and time as the card prints them ('Thu Nov 5 · 4 PM PT'); null on the archive. */
  time: string | null;
  /**
   * A scheduled card's start as the cell prints it in the score position: '4 PM', 'Tue 3:30 PM' when it is
   * not on its round's day, 'TBD' with no time. Absent on a card that is not scheduled (the archive).
   */
  clock?: string | null;
  /** The site the source names (the finals' neutral field), or null. */
  site: string | null;
  /** The game page (src/domain/games/game-id.ts gameHref) when a game is joined; null on the archive and before a game is listed. */
  href: string | null;
  /**
   * The card's screen-reader text, as the text nodes it renders: the archive's sentence and its tail (kept as
   * two nodes so /history/2025-26 renders byte for byte as before), a live card's one whole sentence.
   */
  sentence: readonly string[];
  /** The one-line note under the two lines ("Overtime", "Thu Nov 5 · 4 PM PT"), or null. */
  note: string | null;
}

export interface BracketRoundView {
  /** Unique in the division (a React key). */
  key: string;
  /** "Quarterfinals", "Play-in". */
  name: string;
  /** "Nov 5", after the round's name. */
  dateLabel: string;
  cards: BracketCardView[];
  /** "Mt. Carmel (1), Rancho Bernardo (2)": the teams that skip this round, or null. */
  byes: string | null;
  /** Games beside this round that feed nothing ('Third place', 'Fifth place'), drawn under its cards. */
  extra?: Array<{ name: string; cards: BracketCardView[] }>;
}

export interface BracketDivisionView {
  rounds: BracketRoundView[];
}
