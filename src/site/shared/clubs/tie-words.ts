/**
 * The words for a player's tie to a club, and for the rosters the club pages name players from.
 *
 * `unknown` is never worded as current: it reads "Listed by <source>, <date>".
 */

import { partialDate, partialDateKind } from '../../../core/dates';
import type { Club, ClubAffiliation } from '../../../domain/clubs/clubs-schema';
import { getJvClubAffiliations } from '../../../store/clubs/clubs';
import { sourceName } from './source-words';

/**
 * A tie's status in words (DESIGN §17.3), on `pageClub`'s page:
 *
 *   asOf          current                      past                     unknown
 *   day/month/yr  Current, as of Jul 8, 2026   Earlier, Jul 18, 2025    Listed by the Gilroy Dispatch, Jul 18, 2025
 *   season        Current, 2025-26 season      Earlier, 2024-25 season  Listed by NCSA, 2024-25 season
 *   range         Current, 2025–2026           Earlier, 2019–2022       Listed by NCSA, 2015–2018
 *   none          Current                      Earlier                  Listed by NCSA; no date given
 *
 * "Listed by" names the source whose own date is the `asOf`, else the first source.
 */
export function statusWords(aff: Pick<ClubAffiliation, 'status' | 'asOf' | 'sources'>, pageClub: Club): string {
  const when = aff.asOf === null ? null : partialDate(aff.asOf);
  switch (aff.status) {
    case 'current': {
      if (when === null) return 'Current';
      const kind = partialDateKind(aff.asOf!);
      return kind === 'season' || kind === 'range' ? `Current, ${when}` : `Current, as of ${when}`;
    }
    case 'past':
      return when === null ? 'Earlier' : `Earlier, ${when}`;
    case 'unknown': {
      const by = aff.sources.find((s) => s.sourceDate !== null && s.sourceDate === aff.asOf) ?? aff.sources[0];
      const name = sourceName(by, pageClub);
      return when === null ? `Listed by ${name}; no date given` : `Listed by ${name}, ${when}`;
    }
  }
}

/**
 * Whether this build lists JV players' club ties (data/<sport>/clubs.json's memberships served as `jvAffiliations`):
 * when it does, the club pages say they name the JV lists' players too.
 */
export function listsJvTies(): boolean {
  return getJvClubAffiliations().length > 0;
}

/**
 * "varsity rosters", or "varsity rosters and JV lists" when JV ties are listed: what the club pages name players from.
 */
export function rostersWords(): string {
  return listsJvTies() ? 'varsity rosters and JV lists' : 'varsity rosters';
}

/** "82 varsity rosters", or "82 varsity rosters and their JV lists" when JV ties are listed. */
export function trackedRostersWords(trackedTeams: number): string {
  return listsJvTies() ? `${trackedTeams} varsity rosters and their JV lists` : `${trackedTeams} varsity rosters`;
}
