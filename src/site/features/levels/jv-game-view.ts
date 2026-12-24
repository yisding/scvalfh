/**
 * One JV game's page model: the shared one (level-game-view.ts) and the varsity game played beside it
 * (src/domain/levels/jv-standings.ts jvVarsityTwins), which the page names and links and never mixes in.
 *
 * SERVER-ONLY: reads src/store/levels/jv and src/store/season.
 */

import { shortDate } from '../../../core/dates';
import { gameHref } from '../../../domain/games/game-id';
import { getJvPartScoreNote, getJvVarsityGame } from '../../../store/levels/jv';
import { describeGame } from '../../shared/games/describe-game';
import { JV } from './jv';
import { buildLevelGame, levelGameParams } from './level-game-view';
import type { LevelGameModel } from './level-game-view';

export interface JvGameModel extends LevelGameModel {
  /** The varsity game played beside this one, with its page and its result in words. */
  varsity: { href: string; sentence: string; dateLabel: string; sameDay: boolean } | null;
  /** The box scores are withheld with the score: what the coach entered may be another game's, or nothing. */
  statsWithheld: boolean;
}

/** The page's params: every listed JV game's slug. */
export function jvGameStaticParams(): Array<{ id: string }> {
  return levelGameParams(JV);
}

/** The model for a slug; undefined for a segment that is no JV game's. */
export function buildJvGameView(param: string): JvGameModel | undefined {
  const model = buildLevelGame(JV, param);
  if (!model) return undefined;
  const twin = getJvVarsityGame(model.game.contestId);
  return {
    ...model,
    varsity: twin
      ? {
          href: gameHref(twin),
          sentence: describeGame(twin).sentence,
          dateLabel: shortDate(twin.dateLocal),
          sameDay: twin.dateKey === model.game.dateKey,
        }
      : null,
    // A score of part of the game says nothing against the box scores, which are of the whole of it.
    statsWithheld: model.scoreWithheld && getJvPartScoreNote(model.game) === null,
  };
}
