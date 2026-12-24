import type { Game } from '../../../model/game';

import type { Perspective } from './describe-game';

/** What every game row and log row takes. */
export interface GameBaseProps {
  game: Game;
  /** Orients "vs / at" and the W/L/T from this team's side. */
  perspective?: Perspective | null;
  /**
   * Print the game's kind in the row's note (`Non-league`, or the postseason round). Never the †, which
   * travels with the score. Set it false where the kind is printed elsewhere, or where every game is the
   * same kind and marking each one is noise — a CCS bracket (DESIGN §5.4).
   */
  showChips?: boolean;
}
