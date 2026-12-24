/**
 * What a level below varsity does with a MaxPreps row that is not a game as it stands, by rule and not contest by
 * contest (those are ./jv-corrections.ts). src/store/levels/jv.ts applies all three, src/store/levels/freshman.ts the
 * first two:
 *
 *   - `withoutUnsetGames`: a row with no opponent or no date yet is not listed;
 *   - `withholdImplausibleStarts`: a start no school game has is not shown; the game keeps its day;
 *   - `withoutPlaceholderCopies`: a JV row against "Non JV Opponent" that repeats a JV game with a named opponent is not
 *     listed, and `copySlugs` sends its address to the game it repeats.
 *
 * Pure: no I/O.
 */

import { NON_JV_OPPONENT_ID, withCrossLevelNames } from '../games/cross-level';
import { baseGameSlug } from '../games/game-slug';
import type { Game } from '../../model/game';
import type { ContestId } from '../../model/ids';

/**
 * MaxPreps placeholders that stand for an opponent not set yet, never a team: a game against one is not listed (the
 * varsity pipeline drops "Tournament Opponent" the same way, src/catalog/leagues/config/data-quality.ts
 * `ghostTeamIds`). "Freshman Opponent" (city "Intl") is the freshman schedules' own. "Non JV Opponent" and "Non
 * Freshman Opponent" are not among them: such a game was played against a side MaxPreps does not name
 * (src/domain/games/cross-level.ts).
 */
export const UNSET_OPPONENT_IDS: Readonly<Record<string, string>> = {
  'b51244ab-a965-47e5-addb-4f44f26c49ed': '“Freshman Opponent”: a MaxPreps placeholder for a freshman game whose opponent is not set, not a school',
  'b6e1f3f8-f345-4829-80a4-0653a9a36a1d': '“Tournament Opponent”: a MaxPreps placeholder for a tournament game whose opponent is not set, not a school',
};

const NO_DATE = 'MaxPreps has no date for this game yet';

/** A row of the file the site does not list, and why. */
export interface UnlistedGame {
  game: Game;
  reason: string;
}

/**
 * The rows to list, and those with an opponent (UNSET_OPPONENT_IDS) or a date not set yet, left out. MaxPreps stores a
 * game with no date as one of 1900 or 1901, marked `isDateTba`, so listed it would open the season as a past game with
 * no score. The day MaxPreps sets either, the row is a game again.
 */
export function withoutUnsetGames(games: readonly Game[]): { listed: Game[]; dropped: UnlistedGame[] } {
  const listed: Game[] = [];
  const dropped: UnlistedGame[] = [];
  for (const game of games) {
    const unset = [game.home.teamId, game.away.teamId].map((id) => (id === null ? undefined : UNSET_OPPONENT_IDS[id])).find((r) => r !== undefined);
    const reason = unset ?? (game.isDateTba ? NO_DATE : undefined);
    if (reason === undefined) listed.push(game);
    else dropped.push({ game, reason });
  }
  return { listed, dropped };
}

/** The earliest and the latest start (HH:MM, Pacific) shown for a game below varsity. */
export const EARLIEST_START = '07:00';
export const LATEST_START = '21:30';

/**
 * The games with every start before EARLIEST_START or after LATEST_START marked not known (`isTimeTba`), and those
 * contests' times as MaxPreps has them. A coach who picks AM for PM stores a 1:45 AM game. No source gives the right
 * hour, so none is guessed: the page says the day alone. Tournaments do start at 7:00.
 */
export function withholdImplausibleStarts(games: readonly Game[]): { games: Game[]; withheld: Map<ContestId, string> } {
  const withheld = new Map<ContestId, string>();
  const out = games.map((g) => {
    const time = g.dateLocal.slice(11, 16);
    if (g.isTimeTba || (time >= EARLIEST_START && time <= LATEST_START)) return g;
    withheld.set(g.contestId, time);
    return { ...g, isTimeTba: true };
  });
  return { games: out, withheld };
}

/** The score as `teamId`'s side of the game has it, or null while the game has none. */
function scoreFrom(game: Game, teamId: string): string | null {
  const [mine, theirs] = game.home.teamId === teamId ? [game.home, game.away] : [game.away, game.home];
  return mine.score === null || theirs.score === null ? null : `${mine.score}-${theirs.score}`;
}

/**
 * The JV games without a second copy a coach entered against "Non JV Opponent": a row against that placeholder is not
 * listed when the same registry team has another JV row at the same minute with a named opponent, and the placeholder
 * row has no score or the same one. Both stay when only the placeholder row has a score, or when the scores differ:
 * nothing then says which row is the game. A start not known matches nothing.
 */
export function withoutPlaceholderCopies(games: readonly Game[]): { listed: Game[]; dropped: Array<UnlistedGame & { copyOf: ContestId }> } {
  const isPlaceholder = (g: Game): boolean => g.home.teamId === NON_JV_OPPONENT_ID || g.away.teamId === NON_JV_OPPONENT_ID;
  const named = new Map<string, Game[]>();
  for (const g of games) {
    if (g.isTimeTba || isPlaceholder(g)) continue;
    for (const side of [g.home, g.away]) {
      if (side.slug === null) continue;
      const key = `${side.teamId}|${g.dateLocal}`;
      named.set(key, [...(named.get(key) ?? []), g]);
    }
  }
  const listed: Game[] = [];
  const dropped: Array<UnlistedGame & { copyOf: ContestId }> = [];
  for (const g of games) {
    const team = g.home.teamId === NON_JV_OPPONENT_ID ? g.away : g.home;
    const teamId = team.teamId;
    const twin =
      isPlaceholder(g) && !g.isTimeTba && team.slug !== null && teamId !== null
        ? named.get(`${teamId}|${g.dateLocal}`)?.find((n) => scoreFrom(g, teamId) === null || scoreFrom(g, teamId) === scoreFrom(n, teamId))
        : undefined;
    if (twin) dropped.push({ game: g, reason: `a second copy of ${twin.contestId}, which names the opponent, at the same start`, copyOf: twin.contestId });
    else listed.push(g);
  }
  return { listed, dropped };
}

/**
 * The address each second copy would have, and that of the game it repeats, for the redirects
 * (src/store/redirects/jv-games.ts).
 */
export function copySlugs(
  dropped: ReadonlyArray<UnlistedGame & { copyOf: ContestId }>,
  slugOf: (contestId: ContestId) => string | undefined,
): Record<string, string> {
  const moved: Record<string, string> = {};
  for (const { game, copyOf } of dropped) {
    const slug = slugOf(copyOf);
    if (slug !== undefined) moved[baseGameSlug(withCrossLevelNames([game])[0])] = slug;
  }
  return moved;
}
