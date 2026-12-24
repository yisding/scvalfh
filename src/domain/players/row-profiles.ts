/** The recruiting pages a roster row shows, of the pages its player has (data/player-accounts.json). */

import { isCareerPage, maxPrepsCareerId } from './accounts-schema';
import type { GradedRow } from './class-years';
import { classYearAgrees } from './class-years';
import type { PlayerProfile } from './player-profile';
import type { RosterDrift } from './roster-drift';
import type { MergedPlayer } from './roster-row';
import type { SquadLevel } from './team-rosters-schema';

/**
 * Which of a person's recruiting pages her row shows, and the drift of each it leaves out. A page stating a class
 * year the row's grade does not agree with is left out. So is a MaxPreps career page that is not the page of a career
 * MaxPreps lists on this varsity row: the roster stopped listing the player under that career, or the link was never
 * hers. Both are drift (src/domain/players/roster-drift.ts), reported and never a failed load, so a roster refresh that
 * drops one player costs that player's link and nothing else. A JV or freshman row never shows a career page, which is
 * the rule (src/store/players/rosters.ts SQUADS) and no drift. A person with several career pages (two careers MaxPreps
 * gave her) shows on each row the page of its own career; the others are her other careers', left out without drift,
 * unless none is this row's.
 */
export function pagesForRow(a: {
  season: string;
  teamSlug: string;
  level: SquadLevel;
  row: GradedRow & Pick<MergedPlayer, 'fullName'>;
  playerId: string;
  /** The MaxPreps careers of the row's own MaxPreps rows. */
  careers: readonly string[];
  accounts: readonly PlayerProfile[];
}): { profiles: PlayerProfile[]; drift: RosterDrift[] } {
  const drift: RosterDrift[] = [];
  const leftOut = (what: string) => drift.push({ file: 'player-accounts', teamSlug: a.teamSlug, who: a.row.fullName, key: a.playerId, what, leftOut: 'field' });
  const ownCareer = (url: string) => a.careers.some((c) => isCareerPage(url, c));
  const anyOwn = a.accounts.some((x) => x.platform === 'maxpreps' && ownCareer(x.url));
  const profiles = a.accounts.filter((x) => {
    if (x.platform === 'maxpreps') {
      if (a.level !== 'varsity') return false;
      if (!ownCareer(x.url)) {
        if (anyOwn) return false;
        leftOut(`MaxPreps career page ${maxPrepsCareerId(x.url) ?? x.url} is not a career MaxPreps lists on this roster row`);
        return false;
      }
    }
    if (x.classOf !== null && !classYearAgrees(a.season, a.row, x.classOf)) {
      leftOut(`${x.platform} profile says class of ${x.classOf}, the ${a.level === 'jv' ? 'JV list' : a.level === 'freshman' ? 'freshman list' : 'roster'} shows grade ${a.row.grade}`);
      return false;
    }
    return true;
  });
  return { profiles, drift };
}
