/** The league facts a team page writes into its copy, all from config (src/catalog/leagues/leagues.ts). */

import type { PostseasonConfig } from '../../../catalog/leagues/config/shape';
import { getLeague } from '../../../catalog/leagues/leagues';
import type { LeagueId } from '../../../model/ids';

export interface TeamLeagueCopy {
  id: LeagueId;
  /** 'SCVAL' */
  shortName: string;
  postseasonKind: PostseasonConfig['kind'];
  /**
   * The name of the league's own postseason event ('MCAL tournament' is `${short} tournament`;
   * 'Super Regional' for an unbracketed league; 'San Diego Section playoffs'); null for a CCS ladder,
   * whose event is CCS's, and for a league with no postseason (the Sunset).
   */
  postseasonName: string | null;
}

export function leagueCopy(leagueId: LeagueId): TeamLeagueCopy {
  const { id, shortName, postseason } = getLeague(leagueId);
  return {
    id,
    shortName,
    postseasonKind: postseason.kind,
    postseasonName:
      postseason.kind === 'ccs-ladder' || postseason.kind === 'no-postseason' ? null : postseason.name,
  };
}
