/**
 * The JV as a Level (level.ts): its words and addresses, its games from src/store/levels/jv.ts (MaxPreps' JV schedules,
 * supplemented by si.com under src/domain/levels/jv-merge.ts), and what a JV game counts for
 * (src/domain/levels/jv-standings.ts: a JV league game is one whose varsity counterpart counts).
 *
 * JV games stay apart from varsity: nothing here feeds a varsity record, form strip, margin chart or table, so a JV
 * result is never mistaken for a varsity one.
 *
 * SERVER-ONLY: reads src/store/levels/jv, which imports the sport's jv.json.
 */

import { regionOf } from '../../../catalog/leagues/leagues';
import { LISTS_PLAYERS } from '../../../catalog/sports/features';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { localDateKey } from '../../../core/dates';
import { isOfficialJvContestId } from '../../../domain/levels/jv-official';
import { jvOutsideTeamByMaxprepsId, type JvSlotTeam } from '../../../domain/levels/jv-teams';
import type { Game, GameSide } from '../../../model/game';
import {
  getJvClassification,
  getJvCopiedScoreNote,
  getJvCopiedScores,
  getJvFetchedAt,
  getJvGameBySlug,
  getJvGameSlug,
  getJvGameSlugs,
  getJvGames,
  getJvGamesOn,
  getJvLevelScoreNote,
  getJvLevelScores,
  getJvPartScoreNote,
  getJvSchoolSiteDiffersNote,
  jvGameHref,
} from '../../../store/levels/jv';
import { regionIdSuffix } from '../../words/league-words';
import { SECOND_LEVEL } from '../../words/level-words';
import { jvCompetition, jvCountsAs } from './jv-counts-as';
import type { Level, LevelRow } from './level';
import { sideShortName } from './list-steps';

/** The sentence beside a MaxPreps JV final si.com, or a school's own site, reports differently, or null. */
export function jvDiffersNote(game: Game): string | null {
  // A MaxPreps final tied in a sport with no ties (src/domain/levels/tied-scores.ts): what it was and what is shown.
  const tied = getJvLevelScoreNote(game);
  if (tied) return tied;
  // A MaxPreps score that was the varsity game's (src/domain/levels/jv-copied-scores.ts): what it was and what is
  // shown.
  const copied = getJvCopiedScoreNote(game);
  if (copied) return copied;
  // A MaxPreps score of only part of the game (src/domain/levels/jv-corrections.ts scoresWithheld).
  const part = getJvPartScoreNote(game);
  if (part) return part;
  const conflict = game.provenance.scoreConflict;
  if (!conflict || game.provenance.scores === 'sblive') return getJvSchoolSiteDiffersNote(game.contestId);
  return (
    `si.com has ${sideShortName(game.away)} ${conflict.sblive.away}, ${sideShortName(game.home)} ${conflict.sblive.home}; ` +
    'MaxPreps’ score is shown.'
  );
}

/** A same-division game no varsity game matched is `uncounted`: it takes no chip, because the site does not guess. */
function jvRow(game: Game): LevelRow {
  const kind = getJvClassification(game.contestId)?.kind;
  return {
    game,
    differsNote: jvDiffersNote(game),
    chips: kind !== 'uncounted',
    nonLeague: kind === 'non-league',
    fromSchedule: isOfficialJvContestId(game.contestId),
    href: jvGameHref(game) as string,
  };
}

/**
 * York for Santa Catalina's JV slot (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS), for a side outside the registry.
 */
function slotTeam(side: GameSide): JvSlotTeam | undefined {
  const registered = side.slug !== null && getTeamBySlug(side.slug) !== undefined;
  return registered ? undefined : jvOutsideTeamByMaxprepsId(side.teamId);
}

/**
 * A slot team and whose slot it plays, a listing no source has yet, a score reported differently, a cross-level
 * opponent.
 */
function jvNotes(game: Game, crossLevel: string | null): string[] {
  const slot = slotTeam(game.away) ?? slotTeam(game.home);
  const differs = jvDiffersNote(game);
  return [
    ...(slot ? [`${slot.source} ${slot.name} plays ${getTeamBySlug(slot.jvFor)?.name ?? slot.jvFor}’s ${SECOND_LEVEL.short} slot.`] : []),
    // Once its day has passed, the status note says it (src/site/shared/games/describe-game.ts).
    ...(isOfficialJvContestId(game.contestId) && game.status === 'scheduled'
      ? [`Listed from the league’s own ${SECOND_LEVEL.short} schedule; no source lists this game yet.`]
      : []),
    ...(differs ? [differs] : []),
    ...(crossLevel ? [crossLevel] : []),
  ];
}

export const JV: Level = {
  key: 'jv',
  path: '/jv',
  word: SECOND_LEVEL.short,
  title: SECOND_LEVEL.short,
  long: SECOND_LEVEL.long,
  howShown: { href: '/about#jv', label: () => ['How ', SECOND_LEVEL.short, ' games are shown'] },
  indexSuffix: () => (LISTS_PLAYERS ? ` ${SECOND_LEVEL.short} games and roster` : ` ${SECOND_LEVEL.short} games`),
  hasTables: true,
  source: {
    games: getJvGames,
    gamesOn: getJvGamesOn,
    gameBySlug: getJvGameBySlug,
    gameSlugs: getJvGameSlugs,
    slugOf: getJvGameSlug,
    hrefOf: jvGameHref,
  },
  today: () => localDateKey(getJvFetchedAt()),
  row: jvRow,
  // The day page has one JV block per region: `#jv` (NorCal), `#jv-socal`.
  dayAnchor: (league) => (league ? `jv${regionIdSuffix(regionOf(league))}` : null),
  gamePage: {
    slotTeam,
    leagueOf: (side) => {
      const slug = side.slug ?? jvOutsideTeamByMaxprepsId(side.teamId)?.jvFor ?? null;
      return slug ? getTeamBySlug(slug)?.league : undefined;
    },
    competition: jvCompetition,
    countsAs: (game) => {
      const { label, detail } = jvCountsAs(game);
      return { label, detail, sentence: detail };
    },
    notes: jvNotes,
    // A rare score that is the varsity game's (jv-copied-scores.ts), a level final in a sport with no ties (tied-scores.ts), or a
    // score of part of the game (jv-corrections.ts).
    scoreWithheld: (game) =>
      (getJvCopiedScores().has(game.contestId) || getJvLevelScores().has(game.contestId) || getJvPartScoreNote(game) !== null) &&
      game.status !== 'final',
  },
};
