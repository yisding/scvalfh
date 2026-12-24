/**
 * The game page's Game stats section (DATA-SOURCES §1.1k): each followed side's box score for this game, as its coach
 * entered it on MaxPreps (`TeamPlayerStats.games` in data/<sport>/player-stats.json). Pure, so tests can assert it over
 * synthetic box scores (tests/site/features/game/game-stats-view.test.ts) and over the real file
 * (tests/refresh/game-stats.test.ts).
 *
 * What a side's two tables hold is its sport's (`Sport.stats.model`): box-scores/goals.ts, box-scores/basketball.ts,
 * box-scores/volleyball.ts. What a game note adds to them is box-scores/entries.ts's; the row is marked, and the
 * section quotes the note under the tables, so a reader can tell the two sources apart. A tracked stat a player has no
 * number for prints as a dash, never as 0.
 *
 * Shown only for a final where at least one side's entries give a table (a box score can list a lineup and nothing
 * else). Away first, like the scoreboard. A side outside the teams this site follows has no box score to read and is
 * not listed; a followed side with nothing to show says why in one line: its coach entered nothing, or its stats could
 * not be read, or what was entered is another game's (src/store/players/player-stats.ts getGameStatsEntry), neither of
 * which is passed off as nothing entered.
 *
 * The entries are the coach's, not the score's: where they do not add up to the side's score, a note under its tables
 * says so, and the score stays the site's. Two kinds of game get no such note. A forfeit's score is not a game's goals.
 * And a game whose score may leave out or include a tiebreak (a shootout decider, an overtime count the section's rules
 * rule out, an MCAL tournament game whose shootout MaxPreps may record as goals) gets TIEBREAK_CAVEAT for the section
 * instead, which says the two need not agree without saying a shootout was played (the San Diego Section's are
 * inferred, never asserted: src/catalog/leagues/config/sections.ts).
 */

import { getGameStatsEntry, type GameStatsEntry } from '../../../store/players/player-stats';
import { SHOOTOUT_NOTE } from '../../../domain/postseason/league-tournament';
import { SPORT } from '../../../catalog/sports/current';
import type { TeamSlug } from '../../../model/ids';
import type { StatTable } from '../../shared/players/stat-table';
import { overtimeInDoubt } from '../../shared/games/how-decided';
import { BASKETBALL_BOX } from './box-scores/basketball';
import { shownNames, withCredits } from './box-scores/entries';
import { FIELD_COLUMNS, GOALIE_COLUMNS, goalieTable, goalsNote, scoringTable } from './box-scores/goals';
import { lineTable, type LineBox } from './box-scores/line-tables';
import { VOLLEYBALL_BOX } from './box-scores/volleyball';
import type { GameModel } from './game-view';

/** The sentence a section gets when the score may leave out or include a tiebreak. */
export const TIEBREAK_CAVEAT =
  'This game’s score may leave out or include how a tie was broken, so the goals entered here need not add up to it.';

/** Under a side whose table is from the game note alone because its box score could not be read. */
export const UNREAD_WITH_NOTE =
  'The coach’s entries for this game could not be read in the latest update, so only what the game note adds is shown.';

/** A side whose box score is a copy of another game's (src/domain/corrections/box-scores.ts). */
export const MISFILED = 'The stats entered on MaxPreps for this game are another game’s, so they are left out.';

/** The box score of a sport with one line per player, or null in a sport that counts goals. */
const LINE_BOX: LineBox | null =
  SPORT.stats.model === 'basketball' ? BASKETBALL_BOX : SPORT.stats.model === 'volleyball' ? VOLLEYBALL_BOX : null;

export interface GameStatsSide {
  key: string;
  /** The display name, as the page prints it. */
  name: string;
  scoring: StatTable | null;
  /** The side's second table: goalkeeping, or in basketball rebounds, assists and the rest. */
  goalies: StatTable | null;
  /** What the first table is, for its caption: 'scoring' unless given (volleyball: 'attacking and serving'). */
  firstCaption?: string;
  /** What the second table is, for its caption: 'goalkeeping' unless given ('rebounds, assists and defense'). */
  secondCaption?: string;
  /** Why there is no table, when there is none; null when there is one. */
  empty: string | null;
  /** Where the entries and the score disagree, in a sentence; otherwise empty. */
  notes: string[];
}

export interface GameStatsView {
  sides: GameStatsSide[];
  /** The game's note as published, when it added to a shown side's numbers (the rows marked); else null. */
  notedFrom: string | null;
  /** TIEBREAK_CAVEAT, on a game whose score may not count the goals as entered; else null. */
  caveat: string | null;
  /** "G goals", "Sv saves" … for every column any side shows. */
  legend: string[];
}

/**
 * What the section reads of a game page's model: the game, its two sides, and the postseason notes a varsity page
 * has (a JV game page, src/site/features/levels/jv-game-view.ts, has none). A varsity GameModel is one.
 */
export interface GameStatsModel {
  game: GameModel['game'];
  away: Pick<GameModel['away'], 'name' | 'team'>;
  home: Pick<GameModel['home'], 'name' | 'team'>;
  postseasonNotes?: readonly string[];
}

/**
 * Where a side's entries come from: data/field-hockey/player-stats.json, data/<sport>/jv.json (src/store/levels/jv.ts),
 * or a test's own.
 */
export type GameStatsLookup = (contestId: string, slug: TeamSlug) => GameStatsEntry;

/** A game whose score may leave out or include a tiebreak (see the header). */
function tiebreakInDoubt(model: GameStatsModel): boolean {
  return model.game.decider === 'SO' || overtimeInDoubt(model.game) || (model.postseasonNotes ?? []).includes(SHOOTOUT_NOTE);
}

function sideView(
  model: GameStatsModel,
  side: GameStatsModel['away'],
  which: 'home' | 'away',
  lookup: GameStatsLookup,
  caveat: boolean,
): GameStatsSide | null {
  if (!side.team) return null;
  const { box: entered, unread, misfiled, credits } = lookup(model.game.contestId, side.team.slug);
  const box = shownNames(withCredits(entered, credits), side.team.slug);
  const base = { key: side.team.slug, name: side.name };
  if (!box) {
    return {
      ...base,
      scoring: null,
      goalies: null,
      empty: misfiled
        ? MISFILED
        : unread
          ? 'Stats for this game could not be read in the latest update.'
          : 'No stats entered on MaxPreps for this game.',
      notes: [],
    };
  }
  if (LINE_BOX) {
    const { first, second, order, firstCaption, secondCaption, scoreNote } = LINE_BOX;
    const scoring = lineTable(box, first, order);
    const more = lineTable(box, second, order);
    const tables = { scoring, goalies: more, secondCaption, ...(firstCaption ? { firstCaption } : {}) };
    if (!scoring && !more) return { ...base, ...tables, empty: 'No stats entered on MaxPreps for this game.', notes: [] };
    const note = model.game.forfeitBy || !scoreNote ? null : scoreNote(box, model.game[which].score);
    return { ...base, ...tables, empty: null, notes: note ? [note] : [] };
  }
  const scoring = scoringTable(box);
  const goalies = goalieTable(box);
  if (!scoring && !goalies) {
    return { ...base, scoring, goalies, empty: 'No goals, assists or saves entered for this game.', notes: [] };
  }
  // A table from the note alone, for a side whose box score could not be read, says so: it is not
  // all the coach may have entered, so no goals note is worked out from it either.
  if (!entered && unread) {
    return { ...base, scoring, goalies, empty: null, notes: [UNREAD_WITH_NOTE] };
  }
  const note = model.game.forfeitBy || caveat ? null : goalsNote(box, model.game[which].score);
  return { ...base, scoring, goalies, empty: null, notes: note ? [note] : [] };
}

/** The section's model, or null when there is nothing to show: not a final, or no table on either side. */
export function buildGameStatsView(model: GameStatsModel, lookup: GameStatsLookup = getGameStatsEntry): GameStatsView | null {
  if (model.game.status !== 'final') return null;
  // Basketball's score is its points, overtime included, and volleyball's its sets: no tiebreak sits outside either.
  const caveat = !LINE_BOX && tiebreakInDoubt(model);
  const sides = [
    sideView(model, model.away, 'away', lookup, caveat),
    sideView(model, model.home, 'home', lookup, caveat),
  ].filter((s): s is GameStatsSide => s !== null);
  if (!sides.some((s) => s.scoring || s.goalies)) return null;
  const marked = sides.some((s) => [...(s.scoring?.rows ?? []), ...(s.goalies?.rows ?? [])].some((r) => r.noted));
  const shown = new Set(sides.flatMap((s) => [...(s.scoring?.columns ?? []), ...(s.goalies?.columns ?? [])]).map((c) => c.label));
  const legend = (LINE_BOX ? [...LINE_BOX.first, ...LINE_BOX.second] : [...FIELD_COLUMNS, ...GOALIE_COLUMNS])
    .filter((c) => shown.has(c.label))
    .map((c) => `${c.label} ${c.title.toLowerCase()}`);
  return {
    sides,
    notedFrom: marked ? model.game.venue.text : null,
    caveat: caveat ? TIEBREAK_CAVEAT : null,
    legend,
  };
}
