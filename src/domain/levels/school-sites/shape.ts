/**
 * A school's own results page below varsity, as this folder transcribes it, one file per sport. ../jv-school-sites.ts
 * chooses the build's and says how a result is used.
 */

import type { TeamId, TeamSlug } from '../../../model/ids';

/** An opponent outside the registry: the MaxPreps team its games name, and the school's name. */
export interface OutsideOpponent {
  teamId: TeamId;
  name: string;
}

export interface JvSchoolSiteGame {
  dateKey: string;
  /** Wall-clock start, HH:MM, as the page prints it; null where it gives none. */
  time: string | null;
  opponent: TeamSlug | OutsideOpponent;
  /** The page's school hosted. */
  home: boolean;
  /** The page's school's score, then the opponent's; null for a game the page lists as played with no score. */
  score: [number, number] | null;
  /** The opponent forfeited ("Los Altos Forfeit"). */
  opponentForfeit?: true;
}

/** One results page: a school has one for each team it fields at the level (Saint Francis' two freshman teams). */
export interface JvSchoolSite {
  school: TeamSlug;
  /** The schedule page read. */
  url: string;
  readOn: string;
  /** Short words for the page, as a note names it: "Saint Francis’ athletics site". */
  label: string;
  games: readonly JvSchoolSiteGame[];
}
