/**
 * The freshman teams as a Level (level.ts), in girls soccer and boys basketball: the words and addresses, and the games
 * from src/store/levels/freshman.ts (MaxPreps' freshman schedules, and the scores schools' own sites add).
 *
 * The level is kept apart from varsity and the JV exactly as the JV is kept apart from varsity: it feeds no record,
 * form strip, table or rating of either. The site keeps no freshman tables, so a row carries no
 * league or non-league chip and every game page says what the game counts for.
 *
 * SERVER-ONLY: reads src/store/levels/freshman, which imports the sport's freshman.json where there is one.
 */

import { getLeague } from '../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { localDateKey } from '../../../core/dates';
import type { Game } from '../../../model/game';
import {
  freshmanGameHref,
  getFreshmanFetchedAt,
  getFreshmanGameBySlug,
  getFreshmanGameSlug,
  getFreshmanGameSlugs,
  getFreshmanGames,
  getFreshmanGamesOn,
  getFreshmanLevelScoreNote,
  getFreshmanSchoolSiteDiffersNote,
} from '../../../store/levels/freshman';
import { FRESHMAN_LEVEL } from '../../words/level-words';
import type { Level, LevelRow } from './level';

/** The sentence every freshman game page carries: what the level counts for. */
export const FRESHMAN_COUNTS_NOTE =
  'A freshman game counts in no varsity or JV record, table or rating, and the site keeps no freshman tables.';

/**
 * The one note a row can carry: a tied final withheld in a sport with no ties (src/domain/levels/tied-scores.ts), or a
 * final a school's own site has with another score (src/domain/levels/jv-school-sites.ts).
 */
const freshmanScoreNote = (game: Game): string | null =>
  getFreshmanLevelScoreNote(game) ?? getFreshmanSchoolSiteDiffersNote(game.contestId);

function freshmanRow(game: Game): LevelRow {
  return {
    game,
    differsNote: freshmanScoreNote(game),
    chips: false,
    nonLeague: false,
    fromSchedule: false,
    href: freshmanGameHref(game) as string,
  };
}

function freshmanNotes(game: Game, crossLevel: string | null): string[] {
  const scoreNote = freshmanScoreNote(game);
  return [...(crossLevel ? [crossLevel] : []), ...(scoreNote ? [scoreNote] : []), FRESHMAN_COUNTS_NOTE];
}

export const FRESHMAN: Level = {
  key: 'freshman',
  path: '/freshman',
  word: FRESHMAN_LEVEL.long,
  title: FRESHMAN_LEVEL.longTitle,
  long: FRESHMAN_LEVEL.long,
  howShown: { href: '/freshman#about', label: () => 'How freshman games are shown' },
  indexSuffix: () => [' ', FRESHMAN_LEVEL.long, ' games'],
  hasTables: false,
  source: {
    games: getFreshmanGames,
    gamesOn: getFreshmanGamesOn,
    gameBySlug: getFreshmanGameBySlug,
    gameSlugs: getFreshmanGameSlugs,
    slugOf: getFreshmanGameSlug,
    hrefOf: freshmanGameHref,
  },
  today: () => {
    const at = getFreshmanFetchedAt();
    return at === null ? '' : localDateKey(at);
  },
  row: freshmanRow,
  // One block on the day page, whatever the league: every league with freshman games is in NorCal.
  dayAnchor: () => 'freshman',
  gamePage: {
    slotTeam: () => undefined,
    leagueOf: (side) => (side.slug ? getTeamBySlug(side.slug)?.league : undefined),
    competition: (_game, league) =>
      league
        ? { name: `${getLeague(league).shortName} ${FRESHMAN_LEVEL.long}`, href: `/freshman/${league}` }
        : { name: FRESHMAN_LEVEL.short, href: '/freshman' },
    countsAs: () => ({
      label: [FRESHMAN_LEVEL.longTitle, ' game'],
      detail: 'In no varsity or JV record or table.',
      sentence: FRESHMAN_COUNTS_NOTE,
    }),
    notes: freshmanNotes,
    scoreWithheld: (game) => getFreshmanLevelScoreNote(game) !== null && game.status !== 'final',
  },
};
